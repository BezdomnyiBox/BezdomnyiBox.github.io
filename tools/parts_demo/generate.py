"""Экспорт всех веток демо для GitHub Pages. Данные и реплики вымышлены."""
import json
from pathlib import Path
from typing import TypedDict

from langchain.tools import tool
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

OUT = Path(__file__).resolve().parents[2] / "projects" / "parts-flow.js"
BODIES = {"sedan": "Седан", "hatch": "Хэтчбек", "unknown": "Не знаю кузов"}
# Цена в целых рублях за комплект. Каталог предназначен только для демонстрации.
PRODUCTS = [
    dict(body="sedan", sku="DM-14", name="Линия", price=1490, stock=5, pickup="Завтра"),
    dict(body="sedan", sku="DM-21", name="Ливень", price=2190, stock=2, pickup="Сегодня"),
    dict(body="hatch", sku="DM-31", name="Бриз", price=1690, stock=3, pickup="Завтра"),
    dict(body="hatch", sku="DM-32", name="Ливень", price=2290, stock=0, pickup="Сегодня"),
]
EXTRA = dict(name="Омыватель, 4 л", sku="DM-04", price=290)


class State(TypedDict, total=False):
    body: str
    offers: list[dict]
    sku: str
    extra: bool
    quote: dict
    approved: bool
    result: dict


def rub(price):
    return f"{price:,}".replace(",", " ") + " ₽"


@tool
def find_wipers(body: str) -> list[dict]:
    """Найти доступные комплекты для выбранного кузова тестовой Corolla 2019."""
    return [p for p in PRODUCTS if p["body"] == body and p["stock"] > 0]


@tool
def calculate_quote(body: str, sku: str, extra: bool) -> dict:
    """Рассчитать сумму по тестовому каталогу, проверив остаток и кузов."""
    item = next((p for p in PRODUCTS if p["body"] == body and p["sku"] == sku and p["stock"] > 0), None)
    if not item:
        raise ValueError("Нет предложения для этого кузова")
    return {"item": item, "addon": EXTRA if extra else None, "total": item["price"] + (EXTRA["price"] if extra else 0)}


def choice(key, label, note="", reply=""):
    return {"key": key, "label": label, "note": note, "reply": reply or label}


def screen(state, stage, prompt, options):
    return dict(stage=stage, prompt=prompt, options=options, body=state.get("body"),
                quote=state.get("quote"))


def ask(state, stage, prompt, options):
    answer = interrupt(screen(state, stage, prompt, options))
    if answer not in {opt["key"] for opt in options}:
        raise ValueError("Ответ не соответствует текущему шагу")
    return answer


def vehicle(state):
    answer = ask(state, "vehicle", "Уточните, пожалуйста, какой у вас кузов. От него зависит, какие щётки подойдут.",
                 [choice(k, label) for k, label in BODIES.items()])
    return {"body": answer}


def lookup(state):
    return {"offers": find_wipers.invoke({"body": state["body"]})}


def offer(state):
    items = state["offers"]
    text = ("Есть два комплекта. Если можете подождать до завтра, сэкономите "
            + rub(items[1]["price"] - items[0]["price"]) + ".") if len(items) == 2 else (
            "Нашёл один комплект на завтра. На сегодня подходящих щёток нет.")
    options = [choice(item["sku"], f'«{item["name"]}» · {rub(item["price"])}',
                      f'{item["pickup"]} · {item["sku"]}',
                      f'Беру «{item["name"]}» за {rub(item["price"])}. Заберу {item["pickup"].lower()}.') for item in items]
    options.append(choice("help", "Спрошу у продавца", reply="Хочу посмотреть другие варианты. Поможет продавец?"))
    return {"sku": ask(state, "offer", text, options)}


def extra(state):
    base = calculate_quote.invoke({"body": state["body"], "sku": state["sku"], "extra": False})
    options = [choice("add", "Добавить за " + rub(EXTRA["price"]), reply="Да, добавьте омыватель."),
               choice("skip", "Только щётки", reply="Спасибо, нужны только щётки.")]
    answer = ask({**state, "quote": base}, "extra",
                 f'Добавить к щёткам 4 литра жидкости для омывателя за {rub(EXTRA["price"])}? Заберёте всё вместе.', options)
    return {"extra": answer == "add"}


def price(state):
    args = {k: state[k] for k in ("body", "sku", "extra")}
    return {"quote": calculate_quote.invoke(args)}


def approve(state):
    quote = state.get("quote")
    if quote:
        prompt = (f'Комплект «{quote["item"]["name"]}»'
                  + (" и омыватель" if quote["addon"] else "")
                  + f'. Самовывоз — {quote["item"]["pickup"].lower()}. Итого {rub(quote["total"])}. Подтверждаете заявку?')
    elif state["body"] == "unknown":
        prompt = "Без кузова я не могу проверить совместимость. Подготовить вопрос специалисту по подбору?"
    else:
        prompt = "Передать специалисту модель, кузов и ваш запрос? Он проверит другие варианты."
    action = "Подтвердить заявку" if quote else "Передать специалисту"
    return {"approved": ask(state, "confirm", prompt,
                            [choice("yes", action, reply="Да, всё верно." if quote else "Да, передайте мой вопрос."),
                             choice("cancel", "Пока не нужно")]) == "yes"}


def complete(state):
    if not state["approved"]:
        stage, text = "cancelled", "Хорошо, заявку не оформляю. Можно вернуться к подбору."
    elif state.get("quote"):
        stage, text = "ready", "Заявка собрана. Продавцу осталось подтвердить наличие и согласовать выдачу."
    else:
        stage, text = "manual", "Вопрос для специалиста готов. В заявке есть всё, что мы уже выяснили."
    return {"result": screen(state, stage, text, [])}


def build():
    graph = StateGraph(State)
    for node in (vehicle, lookup, offer, extra, price, approve, complete):
        graph.add_node(node.__name__, node)
    graph.add_edge(START, "vehicle")
    graph.add_conditional_edges("vehicle", lambda s: "approve" if s["body"] == "unknown" else "lookup")
    graph.add_conditional_edges("lookup", lambda s: "offer" if s["offers"] else "approve")
    graph.add_conditional_edges("offer", lambda s: "approve" if s["sku"] == "help" else "extra")
    graph.add_edge("extra", "price")
    graph.add_edge("price", "approve")
    graph.add_edge("approve", "complete")
    graph.add_edge("complete", END)
    return graph.compile(checkpointer=InMemorySaver())


def walk(path):
    # Каждая ветка воспроизводится в отдельной сессии из фиксированного запроса.
    graph = build()
    config = {"configurable": {"thread_id": "demo"}}
    state = graph.invoke({}, config)
    for key in path:
        if not state.get("__interrupt__"):
            raise ValueError("Сценарий уже завершён")
        state = graph.invoke(Command(resume=key), config)
    return state["__interrupt__"][0].value if state.get("__interrupt__") else state["result"]


def export():
    screens = {}

    def visit(path):
        item = walk(path)
        screens["/".join(path)] = item
        for opt in item["options"]:
            visit([*path, opt["key"]])

    visit([])
    data = {"bodies": BODIES, "screens": screens}
    return ("// Создано tools/parts_demo/generate.py\nconst partsDemo = "
            + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")


if __name__ == "__main__":
    OUT.write_text(export(), encoding="utf-8", newline="\n")
    print(OUT)
