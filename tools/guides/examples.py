"""Сборка архивов из тех же фрагментов, которые читатель видит в гайдах."""
import textwrap
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

INSTRUCTIONS = {
    "phpunit": """PHP 8.3+ и Composer 2
Установите зависимости в папке с распакованным примером.
composer require --dev "phpunit/phpunit:^12.5"

php vendor/bin/phpunit first/CheckoutTest.php --testdox
Первая версия намеренно даёт три ошибки.

php vendor/bin/phpunit final/CheckoutTest.php --testdox
В итоговой версии должны пройти все шесть тестов.""",
    "messenger": """PHP 8.2+ и Composer 2
В каталоге sync выполните две команды.
composer require "symfony/messenger:^7.4"
php demo.php

Каталог queue содержит пример для проекта Symfony 7.4 с Flex и Doctrine DBAL.
В отдельном учебном проекте установите symfony/messenger и symfony/doctrine-messenger.
Перенесите классы из queue/src и объедините конфигурацию Messenger с текущей.
Используйте только тестовую БД. Проверьте конфигурацию и запустите воркер.
php bin/console debug:messenger
php bin/console messenger:setup-transports
php bin/console app:queue-offer
php bin/console messenger:stats offers
php bin/console messenger:consume offers --limit=1 --time-limit=15 -vv
php bin/console messenger:stats offers""",
    "langgraph": """Python 3.12 в отдельном виртуальном окружении
python -m pip install "langgraph>=1,<2" "langchain>=1,<2"
python order.py

Пример проверяет подтверждение, отмену и запрос специалисту. Ключи API не нужны.""",
    "sql": """PostgreSQL 16+
Запускайте только в новой пустой учебной базе. Сценарий создаёт таблицы и изменяет данные.
Сначала выполните setup.sql один раз. Затем запускайте блоки queries.sql по очереди.
Повторите транзакцию резервирования. Вторая попытка должна вернуть ноль строк.""",
    "docker": """Docker Compose v2
Скопируйте .env.example в .env рядом с compose.yaml и задайте локальный пароль.
docker compose config --quiet
docker compose up -d --build
docker compose ps

Проверьте http://127.0.0.1:8000/health и состояние db.
Отклик API подтверждает запуск приложения. Он не проверяет подключение к базе.
Для остановки используйте docker compose down. Именованный том сохранится.""",
    "ml": """Python 3.12 в отдельном виртуальном окружении
Распакуйте пример в пустую папку. Скрипты создают orders.csv и reorder_model.joblib.
python -m pip install pandas scikit-learn joblib fastapi uvicorn
python sample.py
python train.py
python -m uvicorn app.main:app

На http://127.0.0.1:8000/docs проверьте POST /predict с телом из request.json.
Используйте только модель, которую обучили сами. Все данные синтетические.""",
}


def files(guide):
    slug = guide["slug"]
    blocks = [(sid, lang, name, textwrap.dedent(body).strip())
              for sid, _, sections in guide["sections"] for block in sections if block[0] == "code"
              for _, lang, name, body in [block]]
    named = {name: body for _, _, name, body in blocks if name}
    result = {"README.txt": INSTRUCTIONS[slug]}
    if slug == "phpunit":
        test = named["CheckoutTest.php"]
        result["first/checkout.php"] = named["checkout.php · первая версия"]
        result["first/CheckoutTest.php"] = test
        result["final/checkout.php"] = named["checkout.php · итоговая версия"] + "\n\n" + named["checkout.php · дополнение"]
        extra = textwrap.indent(named["CheckoutTest.php · метод"], "    ")
        result["final/CheckoutTest.php"] = test.removesuffix("}") + "\n" + extra + "\n}"
    elif slug == "messenger":
        for _, lang, name, body in blocks:
            if lang in ("php", "yaml"):
                result[("sync/" if name == "demo.php" else "queue/") + name] = body
    elif slug == "langgraph":
        result["order.py"] = "\n\n".join(body for _, lang, _, body in blocks if lang == "python")
    elif slug == "sql":
        commands = [body for _, lang, _, body in blocks if lang == "sql"]
        result["setup.sql"] = "\n\n".join(commands[:2])
        result["queries.sql"] = "\n\n".join(commands[2:])
    elif slug == "docker":
        for name, body in named.items():
            if name.startswith("frontend/"):
                continue
            result[".env.example" if name == ".env" else name] = body
    elif slug == "ml":
        result["sample.py"] = named["sample.py"]
        result["train.py"] = "\n\n".join(body for sid, lang, name, body in blocks
                                        if lang == "python" and sid != "cv" and name in (None, "train.py"))
        result["app/main.py"] = named["app/main.py"]
        result["request.json"] = named["Тело POST /predict"]
    return result


def write(guide, directory):
    if guide["slug"] not in INSTRUCTIONS:
        return
    directory.mkdir(exist_ok=True)
    with ZipFile(directory / (guide["slug"] + ".zip"), "w") as archive:
        for name, source in files(guide).items():
            # Постоянные дата и права позволяют повторять сборку без изменений в Git.
            info = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, (source + "\n").encode(), compress_type=ZIP_DEFLATED)
