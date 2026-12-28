"""Практические занятия на примерах одного магазина. Все данные вымышлены."""

PHPUNIT = {
    "slug": "phpunit", "h1": ("Тестируем корзину", "с PHPUnit"),
    "category": "PHP · Тестирование", "icon": "✓", "color": "link",
    "facts": ["PHP 8.3+ · PHPUnit 12.5", "5 уроков", "Практика в терминале"],
    "lead": "Напишем тест до реализации, поймаем ошибку на границе скидки и проверим, что корзина отклоняет неверное количество.",
    "sections": [
        ("rule", "Сначала договоримся о цене", [
            "Покупатель берёт щётки за 1 490 ₽ и омыватель за 290 ₽. Менеджер обещал бесплатную доставку от 2 000 ₽ включительно. До этой суммы доставка стоит 250 ₽. Как проверить изменение тарифа, не оформляя заказы вручную?",
            "Отделим расчёт от сайта. На входе массив цен в копейках, одна цена на штуку. На выходе сумма заказа вместе с доставкой. Пустая корзина недопустима. Нулевая цена разрешена для подарка.",
            ("ul", [
                "Обычный заказ обойдётся в `149000 + 29000 + 25000 = 203000` копеек. Порог проверяем до прибавления доставки.",
                "Если товары стоят 1 999,99 ₽, к ним прибавляем доставку. Если ровно 2 000 ₽, доставку уже оплачивает магазин.",
                "Проверка одной копейки по обе стороны порога отличит условия `>` и `>=`. Тесты только на 1 000 и 3 000 ₽ пропустят ошибку.",
            ]),
        ]),
        ("setup", "Готовим отдельный проект", [
            "Понадобятся Composer 2 и PHP 8.3 или новее с расширениями DOM, XML, XMLWriter и mbstring. Создайте пустую папку. Все файлы урока положите в её корень. Если на рабочем проекте PHP 8.2, используйте совместимую версию PHPUnit, например 11.5.",
            ("code", "bash", "Терминал", """
mkdir checkout-test
cd checkout-test
composer require --dev "phpunit/phpunit:^12.5"
php vendor/bin/phpunit --version
"""),
            "В Windows с установленным Composer вместо префикса `php vendor/bin/phpunit` можно запустить `vendor\\bin\\phpunit.bat`. Для учебного проекта хватит прямого require. В приложении обычно подключают классы через автозагрузку Composer.",
        ]),
        ("red", "Воспроизводим ошибку", [
            "Начните с функции, которая всегда добавляет доставку. Это первая реализация, с которой тест на пороге обязан упасть.",
            ("code", "php", "checkout.php · первая версия", """<?php
declare(strict_types=1);

function checkout(array $prices): int
{
    return array_sum($prices) + 25_000;
}
"""),
            "Сохраните тест в отдельный файл. Провайдер возвращает именованные наборы. Каждый набор запускается как самостоятельная проверка с понятным именем. assertSame проверяет и значение, и тип.",
            ("code", "php", "CheckoutTest.php", r"""<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/checkout.php';

final class CheckoutTest extends TestCase
{
    public static function orders(): iterable
    {
        yield 'обычный заказ' => [[149_000, 29_000], 203_000];
        yield 'на копейку меньше' => [[199_999], 224_999];
        yield 'ровно порог' => [[150_000, 50_000], 200_000];
        yield 'выше порога' => [[200_001], 200_001];
    }

    #[DataProvider('orders')]
    public function testTotal(array $prices, int $expected): void
    {
        self::assertSame($expected, checkout($prices));
    }

    public function testEmptyCart(): void
    {
        $this->expectException(InvalidArgumentException::class);
        checkout([]);
    }
}
"""),
            ("code", "bash", None, "php vendor/bin/phpunit CheckoutTest.php --testdox"),
            "Ожидаем две успешные проверки и три ошибки. В наборе «ровно порог» результат 225000 превышает ожидаемый на 25000. Эта разница подсказывает, что в сумму попала доставка. Если вместо отчёта видите Class not found, сначала проверьте установку зависимостей.",
        ]),
        ("green", "Исправляем расчёт", [
            "Полностью замените содержимое checkout.php. Проверка типов элементов нужна даже со strict_types, потому что тип array сам по себе допускает любые элементы.",
            ("code", "php", "checkout.php · итоговая версия", """<?php
declare(strict_types=1);

function checkout(array $prices): int
{
    if ($prices === []) {
        throw new InvalidArgumentException('Корзина пуста');
    }
    foreach ($prices as $price) {
        if (!is_int($price) || $price < 0) {
            throw new InvalidArgumentException('Проверьте цену');
        }
    }

    $subtotal = array_sum($prices);
    $shipping = $subtotal >= 200_000 ? 0 : 25_000;
    return $subtotal + $shipping;
}
"""),
            "Повторите запуск. Теперь пройдут все пять проверок. Временно замените >= на > и запустите их снова. Упадёт только «ровно порог». Верните знак равенства. Такой опыт помогает проверить чувствительность набора к реальной ошибке.",
        ]),
        ("limits", "Проверяем границы ответственности", [
            "Правило о количестве находится до расчёта корзины. Добавьте в конец checkout.php функцию, которая собирает строку заказа из цены за штуку и количества. В примере ограничим количество сотней.",
            ("code", "php", "checkout.php · дополнение", """function line(int $price, int $quantity): array
{
    if ($quantity < 1 || $quantity > 100) {
        throw new InvalidArgumentException('Недопустимое количество');
    }
    return array_fill(0, $quantity, $price);
}"""),
            "Добавьте метод внутрь CheckoutTest перед последней фигурной скобкой. Запустите тесты ещё раз. Ожидается шесть успешных проверок.",
            ("code", "php", "CheckoutTest.php · метод", """public function testZeroQuantity(): void
{
    $this->expectException(InvalidArgumentException::class);
    line(149_000, 0);
}"""),
            "В реальном магазине цены берут из доверенного каталога и ограничивают размер корзины. Такой тест проверяет формулу, но ничего не говорит об актуальности цены или наличии товара. Для этого нужны отдельные проверки на границе с каталогом.",
        ]),
    ],
    "next": "Добавьте проверку на 101 штуку и отдельный набор с бесплатным подарком. Затем посмотрите, как вынести работу с заказом из HTTP-запроса.",
    "links": [("Symfony Messenger", "messenger.html"), ("Документация PHPUnit", "https://docs.phpunit.de/en/12.5/writing-tests-for-phpunit.html")],
}

MESSENGER = {
    "slug": "messenger", "h1": ("Очереди в", "Symfony Messenger"),
    "category": "Symfony · Backend", "icon": "MQ", "color": "ts",
    "facts": ["Symfony 7.4 · PHP 8.2+", "5 уроков", "Два режима обработки"],
    "lead": "Соберём шину сообщений в одном файле, затем перенесём обработку заявки в очередь. Разберём падение воркера между отправкой и подтверждением.",
    "sections": [
        ("parts", "Что происходит после клика", [
            "Магазин сохранил заявку №42. Покупатель может сразу увидеть её номер. Подготовка предложения для менеджера займёт ещё несколько секунд. Разделим эти действия и проследим, кто отвечает за каждое.",
            ("ul", [
                "**Сообщение** содержит неизменяемые данные задачи. Передадим номер заявки и версию предложения. Полный профиль клиента в очередь не нужен.",
                "**Шина** принимает сообщение через dispatch. Промежуточные обработчики решают, вызвать код здесь или передать данные в транспорт.",
                "**Транспорт** хранит ожидающие задачи. **Воркер** читает их, запускает обработчик и подтверждает успешную обработку.",
            ]),
            "Сначала проверим логику вообще без транспорта. Тогда ошибку в обработчике легко отличить от остановленного воркера.",
        ]),
        ("sync", "Запускаем без сервера", [
            "В пустой папке с PHP и Composer выполните команду и сохраните файл рядом с composer.json.",
            ("code", "bash", None, 'composer require "symfony/messenger:^7.4"'),
            ("code", "php", "demo.php", r"""<?php
declare(strict_types=1);

use Symfony\Component\Messenger\Handler\HandlersLocator;
use Symfony\Component\Messenger\MessageBus;
use Symfony\Component\Messenger\Middleware\HandleMessageMiddleware;

require __DIR__ . '/vendor/autoload.php';

final readonly class PrepareOffer
{
    public function __construct(public int $id, public int $version) {}
}

$handle = static function (PrepareOffer $task): void {
    echo "Предложение {$task->id}/{$task->version}", PHP_EOL;
};
$handlers = new HandlersLocator([PrepareOffer::class => [$handle]]);
$bus = new MessageBus([new HandleMessageMiddleware($handlers)]);

echo "До", PHP_EOL;
$bus->dispatch(new PrepareOffer(42, 1));
echo "После", PHP_EOL;
"""),
            "Выполните `php demo.php`. Получится «До», «Предложение 42/1», «После». Мы зарегистрировали только обработку. Здесь dispatch завершится после вызова функции. Если добавить второй dispatch, функция выполнится ещё раз.",
        ]),
        ("route", "Добавляем транспорт Doctrine", [
            "Для этой части нужен отдельный проект Symfony 7.4 с Flex, Doctrine DBAL, доступной учебной базой и автоконфигурацией App. Перенесём классы в src. Установите транспорт командой `composer require symfony/messenger symfony/doctrine-messenger`.",
            ("code", "php", "src/Message/PrepareOffer.php", r"""<?php
namespace App\Message;

final readonly class PrepareOffer
{
    public function __construct(public int $id, public int $version) {}
}"""),
            ("code", "php", "src/MessageHandler/PrepareOfferHandler.php", r"""<?php
namespace App\MessageHandler;

use App\Message\PrepareOffer;
use Psr\Log\LoggerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class PrepareOfferHandler
{
    public function __construct(private LoggerInterface $logger) {}

    public function __invoke(PrepareOffer $task): void
    {
        $this->logger->info('Заявка {id}, версия {v}', [
            'id' => $task->id, 'v' => $task->version,
        ]);
    }
}"""),
            "В учебном обработчике оставляем только запись в лог. Следующий фрагмент объедините с существующей секцией framework.messenger. Для неудачных задач выделим отдельное имя очереди, даже если база одна.",
            ("code", "yaml", "config/packages/messenger.yaml", r"""framework:
    messenger:
        failure_transport: failed
        transports:
            offers:
                dsn: 'doctrine://default?queue_name=offers'
                retry_strategy:
                    max_retries: 2
                    delay: 1000
                    multiplier: 2
                    jitter: 0
            failed: 'doctrine://default?queue_name=failed'
        routing:
            'App\Message\PrepareOffer': offers
"""),
            "Проверьте регистрацию через `php bin/console debug:messenger`. В учебной базе создайте таблицу командой `php bin/console messenger:setup-transports`. В продакшене согласуйте создание таблицы с миграциями.",
        ]),
        ("worker", "Проверяем очередь по шагам", [
            "Добавьте консольную команду для отправки одной задачи. Для повторного запуска используйте ту же тестовую заявку.",
            ("code", "php", "src/Command/QueueOfferCommand.php", r"""<?php
namespace App\Command;

use App\Message\PrepareOffer;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Messenger\MessageBusInterface;

#[AsCommand(name: 'app:queue-offer')]
final class QueueOfferCommand extends Command
{
    public function __construct(private MessageBusInterface $bus)
    {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $this->bus->dispatch(new PrepareOffer(42, 1));
        return Command::SUCCESS;
    }
}"""),
            ("code", "bash", "При остановленных фоновых воркерах", """php bin/console app:queue-offer
php bin/console messenger:stats offers
php bin/console messenger:consume offers --limit=1 --time-limit=15 -vv
php bin/console messenger:stats offers"""),
            "В исходно пустой очереди счётчик сначала покажет одну задачу, после успешного запуска воркера — ноль. Если обработчик сработал сразу, проверьте имя класса в routing. Если задача осталась, сверьте название транспорта и окружение воркера.",
        ]),
        ("retry", "Разбираем сбой после отправки", [
            "Представьте, что внешняя CRM уже приняла заявку, а процесс завершился до подтверждения сообщения. Транспорт вправе выдать его повторно. Даже в очереди без настроенных повторов это возможно.",
            "Для одной версии заявки задайте ключ `offer:42:1`. При повторе отправляйте его же в CRM, если её API поддерживает идемпотентность. Версии 2 соответствует другой ключ. Локальная отметка после HTTP-вызова оставляет окно между двумя системами.",
            "Для записи в свою базу можно выполнить полезное изменение и вставку уникального ключа в одной транзакции. Для согласования записи заказа и публикации задачи применяют transactional outbox. Отдельный процесс публикует сохранённые события, а потребитель допускает повтор.",
            "Временная ошибка в нашем примере даёт ещё две попытки примерно через 1 и 2 секунды после очередного сбоя. Проверьте `php bin/console messenger:failed:show`, устраните причину и повторите конкретное сообщение по его идентификатору. Для проверки используйте только учебные данные.",
        ]),
    ],
    "next": "Замените логирование записью в учебную таблицу с уникальным ключом из id и версии. Повторите одну задачу дважды и сравните количество строк.",
    "links": [("Паттерн Command", "symfony-patterns.html#command"), ("Документация Messenger", "https://symfony.com/doc/7.4/messenger.html")],
}

LANGGRAPH = {
    "slug": "langgraph", "folder": "ai", "page": "ai",
    "parent": ("AI и LLM", "../ai.html"),
    "h1": ("LangGraph", "и подтверждение заказа"),
    "category": "Python · LangChain", "icon": "LG", "color": "react",
    "facts": ["Python 3.12 · LangGraph 1.x", "5 уроков", "Без API-ключа"],
    "lead": "Соберём граф для подбора щёток. Покупатель увидит предложение и решит, нужна ли заявка. Неизвестный кузов отправит диалог на ручную проверку.",
    "sections": [
        ("route", "Рисуем три исхода на бумаге", [
            "По запросу «Дворники на Corolla» нельзя обещать совместимость. В учебной задаче у нас одна модель и два кузова. Каталог вымышлен. Для реальной продажи понадобится проверка модификации и крепления по данным поставщика.",
            ("ul", [
                "Если кузов известен, найдём предложение и остановимся до ответа покупателя.",
                "Если покупатель подтвердил цену, подготовим черновик. Если передумал, вернём отмену.",
                "Для отсутствующего варианта вернём задачу специалисту без цены и артикула.",
            ]),
            "Инструмент LangChain читает данные. LangGraph отвечает за порядок шагов и точку остановки. Здесь достаточно словаря и точного сравнения. Модель может понадобиться раньше, при разборе свободного текста.",
        ]),
        ("state", "Описываем состояние и каталог", [
            "Понадобятся Python 3.12 и чистое виртуальное окружение. В Windows запустите `py -3.12 -m venv .venv` и `.venv\\Scripts\\activate.bat` в cmd. В Linux или macOS выполните `python3.12 -m venv .venv` и `source .venv/bin/activate`.",
            ("code", "bash", None, 'python -m pip install "langgraph>=1,<2" "langchain>=1,<2"'),
            "Дальше все блоки Python идут в один файл order.py по порядку. TypedDict описывает поля для анализатора типов. Проверку внешнего ввода выполняет приложение.",
            ("code", "python", "order.py · 1/4", '''from typing import TypedDict
from langchain.tools import tool
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import START, END, StateGraph
from langgraph.types import Command, interrupt

class State(TypedDict, total=False):
    body: str
    offer: str | None
    status: str

@tool
def lookup(body: str) -> str | None:
    """Найти учебное предложение по кузову."""
    return {"седан": "DM-14 · 1490 ₽",
            "хэтчбек": "DM-31 · 1890 ₽"}.get(body)

def search(state: State) -> State:
    offer = lookup.invoke({"body": state["body"].strip().lower()})
    return {"offer": offer, "status": "ожидает ответа" if offer else "к специалисту"}'''),
            "Функция search возвращает только изменения. Поле body остаётся в состоянии. Результат None нужен, чтобы при отсутствии товара граф завершился без показа неподтверждённой цены.",
        ]),
        ("interrupt", "Останавливаемся до решения", [
            ("code", "python", "order.py · 2/4", '''def confirm(state: State) -> State:
    answer = interrupt({"offer": state["offer"], "question": "Создать заявку?"})
    if type(answer) is not bool:
        raise ValueError("Ожидается True или False")
    return {"status": "черновик" if answer else "отмена"}

builder = StateGraph(State)
builder.add_node("search", search)
builder.add_node("confirm", confirm)
builder.add_edge(START, "search")
builder.add_conditional_edges(
    "search", lambda state: "confirm" if state["offer"] else END
)
builder.add_edge("confirm", END)
graph = builder.compile(checkpointer=InMemorySaver())'''),
            "При вызове interrupt граф сохраняет контрольную точку и возвращает вопрос вызывающей стороне. После продолжения узел confirm запустится с начала. Строки перед interrupt выполнятся повторно, поэтому оставьте там лишь безопасные вычисления.",
        ]),
        ("resume", "Возобновляем тот же диалог", [
            ("code", "python", "order.py · 3/4", '''cfg = {"configurable": {"thread_id": "demo-42"}}
paused = graph.invoke({"body": "Седан"}, config=cfg)
question = paused["__interrupt__"][0].value
print(question["offer"], question["question"])

# В приложении здесь ждём отдельное нажатие покупателя.
result = graph.invoke(Command(resume=True), config=cfg)
print(result["status"])
assert result["status"] == "черновик"'''),
            "Выполните `python order.py`. Ожидаются строки «DM-14 · 1490 ₽ Создать заявку?» и «черновик». Обе операции используют один thread_id и один экземпляр графа. Временное хранилище исчезнет при остановке процесса.",
            "Значение True здесь имитирует подтверждение. Сервер должен проверить, кому принадлежит диалог и какая версия предложения показана. Не используйте bool от произвольной строки. Даже непустая строка «нет» в Python истинна.",
        ]),
        ("cases", "Проверяем отказ и неизвестный кузов", [
            ("code", "python", "order.py · 4/4", '''other = {"configurable": {"thread_id": "demo-43"}}
pending = graph.invoke({"body": "хэтчбек"}, config=other)
assert pending["__interrupt__"][0].value["offer"].startswith("DM-31")
cancelled = graph.invoke(Command(resume=False), config=other)
assert cancelled["status"] == "отмена"

manual = graph.invoke(
    {"body": "не знаю"}, config={"configurable": {"thread_id": "demo-44"}}
)
assert manual["status"] == "к специалисту"
assert manual["offer"] is None and not manual.get("__interrupt__")
print("Все три сценария прошли")'''),
            "Снова запустите файл. Если нет последней строки, найдите первое неудачное утверждение. При неожиданном артикуле проверьте словарь, при отсутствии вопроса проверьте переход из search.",
            "Для реального чата нужны долговременное хранилище, срок действия предложения и повторная сверка цены перед записью. Если цена изменилась, покажите новое предложение и запросите подтверждение заново. В демонстрации никаких записей в CRM нет.",
        ]),
    ],
    "next": "Сравните этот скрипт с диалогом в портфолио. В браузере открываются заранее рассчитанные экраны, поэтому для просмотра не требуется Python.",
    "links": [("Попробовать ИИ-менеджера", "../projects/parts-manager.html"), ("Паузы в LangGraph", "https://docs.langchain.com/oss/python/langgraph/interrupts"), ("Инструменты LangChain", "https://docs.langchain.com/oss/python/langchain/tools")],
}

GUIDES = [PHPUNIT, MESSENGER, LANGGRAPH]
