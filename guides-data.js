// Список гайдов на странице guides.html.
// Чтобы добавить гайд, допишите объект в нужный список и сохраните файл.
//
//   title       — название
//   description — одна-две фразы, о чём гайд
//   url         — ссылка: свой учебник ("guides/имя.html") или внешний сайт ("https://...")
//   category    — подпись над названием (например, "PHP · Symfony")
//   icon        — текст на иконке (2–3 символа)
//   pixel       — имя рисунка в art/icons без расширения (если нужен вместо букв)
//   color       — цвет иконки: php | sf | react | ts | css | docker | sql | ml | git | link | ai

// Учебники, написанные для этого сайта
window.OWN_GUIDES = [
  {
    title: 'Паттерны проектирования в Symfony',
    description: 'Десять паттернов на примерах доставки, оплаты и уведомлений в Symfony 7.4.',
    url: 'guides/symfony-patterns.html',
    category: 'PHP · Symfony',
    icon: 'sf',
    color: 'sf'
  },
  {
    title: 'Тестируем корзину с PHPUnit',
    description: 'Пишем тест до реализации, ловим ошибку на границе тарифа и проверяем итог заказа.',
    url: 'guides/phpunit.html',
    pixel: 'check',
    category: 'PHP · Тестирование',
    icon: '✓',
    color: 'link'
  },
  {
    title: 'Очереди в Symfony Messenger',
    description: 'Переносим обработку заявки в очередь и разбираем повторную доставку сообщения.',
    url: 'guides/messenger.html',
    pixel: 'mail',
    category: 'Symfony · Backend',
    icon: 'MQ',
    color: 'ts'
  },
  {
    title: 'LangGraph и подтверждение заказа',
    description: 'Собираем диалог на Python с паузой, отказом и передачей специалисту. Без API-ключа.',
    url: 'ai/langgraph.html',
    pixel: 'graph',
    category: 'Python · LangChain',
    icon: 'LG',
    color: 'react'
  },
  {
    title: 'ООП на PHP 8',
    description: 'Инкапсуляция, наследование, интерфейсы, композиция, SOLID и объекты-значения.',
    url: 'guides/oop.html',
    pixel: 'cube',
    category: 'Основы',
    icon: 'ООП',
    color: 'php'
  },
  {
    title: 'HTTP и REST API',
    description: 'Методы, коды ответов, проектирование ресурсов, ошибки, аутентификация и CORS.',
    url: 'guides/rest-api.html',
    pixel: 'exchange',
    category: 'Backend',
    icon: 'API',
    color: 'link'
  },
  {
    title: 'SQL на примерах PostgreSQL',
    description: 'JOIN, GROUP BY, CTE, оконные функции, индексы и транзакции.',
    url: 'guides/sql.html',
    pixel: 'database',
    category: 'Базы данных',
    icon: 'SQL',
    color: 'sql'
  },
  {
    title: 'React за один вечер',
    description: 'Компоненты, состояние, эффекты, формы, контекст и свои хуки на TypeScript.',
    url: 'guides/react.html',
    category: 'Frontend',
    icon: 'Re',
    color: 'react'
  },
  {
    title: 'TypeScript без лишней теории',
    description: 'Типы, дженерики, сужение типов, утилиты и проверка данных через Zod.',
    url: 'guides/typescript.html',
    category: 'Frontend',
    icon: 'TS',
    color: 'ts'
  },
  {
    title: 'Docker для разработчика',
    description: 'Dockerfile, Compose, сети, тома и многоэтапная сборка.',
    url: 'guides/docker.html',
    category: 'DevOps',
    icon: 'Do',
    color: 'docker'
  },
  {
    title: 'Git для командной работы',
    description: 'Ветки, хорошие коммиты, отмена изменений, конфликты и pull request.',
    url: 'guides/git.html',
    pixel: 'branch',
    category: 'Инструменты',
    icon: 'git',
    color: 'git'
  },
  {
    title: 'Машинное обучение для разработчика',
    description: 'scikit-learn, метрики, переобучение, YOLO и модель в FastAPI.',
    url: 'guides/ml.html',
    pixel: 'chip',
    category: 'Data · ML',
    icon: 'ML',
    color: 'ml'
  },
  {
    title: 'Первый запрос к LLM',
    description: 'Собираем сообщения, считаем стоимость запросов и ограничиваем время ожидания.',
    url: 'ai/llm-api.html',
    category: 'AI · LLM',
    icon: 'API',
    color: 'ts'
  },
  {
    title: 'Вызов инструментов и агенты',
    description: 'Как модель вызывает функции бэкенда: цикл, описания, результаты, побочные эффекты.',
    url: 'ai/tool-calling.html',
    category: 'AI · LLM',
    icon: 'fn()',
    color: 'react'
  },
  {
    title: 'Безопасность LLM-приложений',
    description: 'Промпт-инъекции, подмена контекста клиента, права в инструментах, утечки ключей.',
    url: 'ai/llm-security.html',
    pixel: 'lock',
    category: 'AI · LLM',
    icon: 'ID',
    color: 'ml'
  },
  {
    title: 'Тестирование LLM-функций',
    description: 'Проверяем права, подменяем ответы модели и разбираем результаты прогона.',
    url: 'ai/llm-testing.html',
    pixel: 'check',
    category: 'AI · Тестирование',
    icon: '✓',
    color: 'link'
  },
  {
    title: 'Symfony AI на практике',
    description: 'Собираем агента для магазина, подключаем учебный каталог и разделяем историю диалогов.',
    url: 'ai/symfony-ai.html',
    category: 'AI · Symfony',
    icon: 'sf',
    color: 'sf'
  },
  {
    title: 'Шрифты и типографика',
    description: 'Выбираем кириллицу, проверяем цифры и настраиваем размеры текста.',
    url: 'design/fonts.html',
    category: 'Дизайн · Типографика',
    icon: 'Aa',
    color: 'css'
  },
  {
    title: 'Законы дизайна',
    description: 'Группируем поля формы и делаем кнопки удобными для нажатия.',
    url: 'design/laws.html',
    category: 'Дизайн · UX',
    icon: 'UX',
    color: 'link'
  },
  {
    title: 'Цвет и палитры',
    description: 'Строим шкалу в OKLCH и проверяем контраст в двух темах.',
    url: 'design/colors.html',
    pixel: 'paint',
    category: 'Дизайн · Цвет',
    icon: 'Co',
    color: 'ml'
  },
  {
    title: 'Анимации и микровзаимодействия',
    description: 'Сравниваем кривые плавности и учитываем настройки движения.',
    url: 'design/motion.html',
    category: 'Дизайн · CSS',
    icon: 'Mo',
    color: 'ts'
  },
  {
    title: 'Доступность интерфейсов',
    description: 'Проверяем клавиатуру, видимость фокуса, подписи полей и сообщения об ошибках.',
    url: 'design/a11y.html',
    category: 'Дизайн · WCAG',
    icon: 'A11y',
    color: 'link'
  },
  {
    title: 'Состояния компонентов',
    description: 'Проектируем загрузку, пустую выдачу и восстановление после ошибки оплаты.',
    url: 'design/states.html',
    category: 'Дизайн · UI',
    icon: 'UI',
    color: 'react'
  },
  {
    title: 'Дизайн-токены',
    description: 'Отделяем палитру от ролей цветов и меняем тему без правок в компонентах.',
    url: 'design/tokens.html',
    category: 'Дизайн · Система',
    icon: '{ }',
    color: 'sql'
  },
  {
    title: 'Учебник по стилям',
    description: 'Прошлая версия сайта — токены, тёмная тема, жидкое стекло (Liquid Glass), объёмные иконки на CSS.',
    url: 'guide.html',
    category: 'CSS',
    icon: 'css',
    color: 'css'
  }
];

// Полезные внешние материалы
window.LINKS = [
  {
    title: 'Паттерны проектирования на PHP',
    description: 'Каталог паттернов с объяснениями и примерами кода на PHP. Refactoring.Guru.',
    url: 'https://refactoring.guru/ru/design-patterns/php',
    category: 'PHP',
    icon: 'php',
    color: 'php'
  },
  {
    title: 'Документация Symfony',
    description: 'Официальная документация фреймворка: сервисы, события, Messenger, безопасность.',
    url: 'https://symfony.com/doc/current/index.html',
    category: 'Symfony',
    icon: 'sf',
    color: 'sf'
  }
];
