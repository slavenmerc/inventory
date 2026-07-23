"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type ToolStatus = "Доступен" | "Выдан" | "На обслуживании";
type View = "Обзор" | "Инструменты" | "Локации" | "Перемещения" | "Роли";

type Tool = {
  id: number;
  code: string;
  name: string;
  category: string;
  status: ToolStatus;
  location: string;
  assignee: string;
  updated: string;
};

type Movement = {
  id: number;
  tool: string;
  from: string;
  to: string;
  person: string;
  date: string;
};

const seedTools: Tool[] = [
  { id: 1, code: "ДР-042", name: "Дрель Makita DDF485", category: "Электроинструмент", status: "Выдан", location: "Цех №1", assignee: "Алексей Смирнов", updated: "Сегодня, 09:42" },
  { id: 2, code: "БГ-018", name: "Болгарка Bosch GWS 9-125", category: "Электроинструмент", status: "Доступен", location: "Склад А", assignee: "—", updated: "Сегодня, 08:15" },
  { id: 3, code: "НК-103", name: "Набор ключей Jonnesway", category: "Ручной инструмент", status: "Выдан", location: "Объект «Север»", assignee: "Иван Петров", updated: "Вчера, 17:30" },
  { id: 4, code: "ЛД-007", name: "Лазерный дальномер Leica", category: "Измерительное", status: "На обслуживании", location: "Сервис", assignee: "Сервисный центр", updated: "22 июля, 14:10" },
  { id: 5, code: "ПФ-024", name: "Перфоратор DeWalt D25133K", category: "Электроинструмент", status: "Доступен", location: "Склад Б", assignee: "—", updated: "21 июля, 11:05" },
  { id: 6, code: "УШ-031", name: "Уровень Stabila 80A", category: "Измерительное", status: "Выдан", location: "Цех №2", assignee: "Михаил Орлов", updated: "20 июля, 16:22" },
];

const seedMovements: Movement[] = [
  { id: 1, tool: "Дрель Makita DDF485", from: "Склад А", to: "Цех №1", person: "Алексей Смирнов", date: "Сегодня, 09:42" },
  { id: 2, tool: "Болгарка Bosch GWS 9-125", from: "Цех №2", to: "Склад А", person: "Мария Волкова", date: "Сегодня, 08:15" },
  { id: 3, tool: "Набор ключей Jonnesway", from: "Склад Б", to: "Объект «Север»", person: "Иван Петров", date: "Вчера, 17:30" },
  { id: 4, tool: "Лазерный дальномер Leica", from: "Цех №1", to: "Сервис", person: "Мария Волкова", date: "22 июля, 14:10" },
];

const viewMeta: Record<View, { title: string; subtitle: string }> = {
  Обзор: { title: "Обзор", subtitle: "Состояние инвентаря на сегодня" },
  Инструменты: { title: "Инструменты", subtitle: "Полный реестр оборудования" },
  Локации: { title: "Локации", subtitle: "Распределение по складам и объектам" },
  Перемещения: { title: "История перемещений", subtitle: "Все выдачи, возвраты и передачи" },
  Роли: { title: "Роли и доступ", subtitle: "Управление ответственными сотрудниками" },
};

const locations = ["Склад А", "Склад Б", "Цех №1", "Цех №2", "Объект «Север»", "Сервис"];
const categories = ["Электроинструмент", "Ручной инструмент", "Измерительное"];

function statusClass(status: ToolStatus) {
  if (status === "Доступен") return "available";
  if (status === "Выдан") return "issued";
  return "service";
}

export default function Home() {
  const [view, setView] = useState<View>("Обзор");
  const [tools, setTools] = useState<Tool[]>(seedTools);
  const [movements, setMovements] = useState<Movement[]>(seedMovements);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"Все" | ToolStatus>("Все");
  const [modal, setModal] = useState<"add" | "edit" | null>(null);
  const [editing, setEditing] = useState<Tool | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      const savedTools = localStorage.getItem("invent-tools");
      const savedMovements = localStorage.getItem("invent-movements");
      if (savedTools) setTools(JSON.parse(savedTools));
      if (savedMovements) setMovements(JSON.parse(savedMovements));
    } catch {}
  }, []);

  useEffect(() => {
    localStorage.setItem("invent-tools", JSON.stringify(tools));
    localStorage.setItem("invent-movements", JSON.stringify(movements));
  }, [tools, movements]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const filteredTools = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return tools.filter((tool) => {
      const matchesText = [tool.code, tool.name, tool.category, tool.location, tool.assignee]
        .join(" ")
        .toLowerCase()
        .includes(normalized);
      return matchesText && (filter === "Все" || tool.status === filter);
    });
  }, [tools, query, filter]);

  const openAdd = () => {
    setEditing(null);
    setModal("add");
  };

  const openEdit = (tool: Tool) => {
    setEditing(tool);
    setModal("edit");
  };

  const saveTool = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next: Tool = {
      id: editing?.id ?? Date.now(),
      code: String(data.get("code")),
      name: String(data.get("name")),
      category: String(data.get("category")),
      status: String(data.get("status")) as ToolStatus,
      location: String(data.get("location")),
      assignee: String(data.get("assignee") || "—"),
      updated: "Только что",
    };

    if (editing) {
      setTools((current) => current.map((tool) => (tool.id === editing.id ? next : tool)));
      if (editing.location !== next.location || editing.assignee !== next.assignee) {
        setMovements((current) => [
          {
            id: Date.now(),
            tool: next.name,
            from: editing.location,
            to: next.location,
            person: next.assignee,
            date: "Только что",
          },
          ...current,
        ]);
      }
      setToast("Карточка инструмента обновлена");
    } else {
      setTools((current) => [next, ...current]);
      setToast("Инструмент добавлен в реестр");
    }
    setModal(null);
  };

  const removeTool = (tool: Tool) => {
    if (!window.confirm(`Удалить «${tool.name}» из реестра?`)) return;
    setTools((current) => current.filter((item) => item.id !== tool.id));
    setToast("Инструмент удалён");
  };

  const exportCsv = () => {
    const header = "Код;Наименование;Категория;Статус;Локация;Ответственный\n";
    const rows = tools
      .map((tool) => [tool.code, tool.name, tool.category, tool.status, tool.location, tool.assignee].join(";"))
      .join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF" + header + rows], { type: "text/csv;charset=utf-8" }));
    link.download = "inventory.csv";
    link.click();
    URL.revokeObjectURL(link.href);
    setToast("Реестр выгружен в CSV");
  };

  const stats = [
    { label: "Всего инструментов", value: tools.length + 122, note: "+6 за этот месяц", tone: "blue", icon: "▦" },
    { label: "Сейчас выдано", value: tools.filter((tool) => tool.status === "Выдан").length + 83, note: "67% от общего числа", tone: "violet", icon: "↗" },
    { label: "На обслуживании", value: tools.filter((tool) => tool.status === "На обслуживании").length + 8, note: "2 просрочено", tone: "orange", icon: "⌁" },
    { label: "Доступно", value: tools.filter((tool) => tool.status === "Доступен").length + 31, note: "Готово к выдаче", tone: "green", icon: "✓" },
  ];

  const renderTable = (compact = false) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Инструмент</th>
            <th>Статус</th>
            <th>Локация</th>
            <th>Ответственный</th>
            <th>Обновлено</th>
            <th aria-label="Действия"></th>
          </tr>
        </thead>
        <tbody>
          {(compact ? tools.slice(0, 5) : filteredTools).map((tool) => (
            <tr key={tool.id}>
              <td>
                <div className="tool-cell">
                  <span className="tool-avatar">{tool.name.slice(0, 1)}</span>
                  <span><strong>{tool.name}</strong><small>{tool.code} · {tool.category}</small></span>
                </div>
              </td>
              <td><span className={`status ${statusClass(tool.status)}`}><i />{tool.status}</span></td>
              <td>{tool.location}</td>
              <td>{tool.assignee}</td>
              <td className="muted">{tool.updated}</td>
              <td>
                <div className="row-actions">
                  <button aria-label={`Изменить ${tool.name}`} onClick={() => openEdit(tool)}>✎</button>
                  <button aria-label={`Удалить ${tool.name}`} className="danger-action" onClick={() => removeTool(tool)}>×</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!compact && filteredTools.length === 0 && <div className="empty">Ничего не найдено. Измените поиск или фильтр.</div>}
    </div>
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">I</span><span>Invent<span>ory</span></span></div>
        <nav aria-label="Основная навигация">
          <p>УПРАВЛЕНИЕ</p>
          {([
            ["Обзор", "⌂"],
            ["Инструменты", "▤"],
            ["Локации", "⌖"],
            ["Перемещения", "⇄"],
          ] as [View, string][]).map(([item, icon]) => (
            <button key={item} className={view === item ? "active" : ""} onClick={() => setView(item)}>
              <span>{icon}</span>{item}{item === "Инструменты" && <b>{tools.length + 122}</b>}
            </button>
          ))}
          <p>НАСТРОЙКИ</p>
          <button className={view === "Роли" ? "active" : ""} onClick={() => setView("Роли")}><span>♙</span>Роли и доступ</button>
        </nav>
        <div className="profile">
          <span className="avatar">КМ</span>
          <span><strong>Кирилл Морозов</strong><small>Администратор</small></span>
          <button aria-label="Настройки профиля">⋮</button>
        </div>
      </aside>

      <section className="content">
        <header>
          <div><h1>{viewMeta[view].title}</h1><p>{viewMeta[view].subtitle}</p></div>
          <div className="header-actions">
            <button className="icon-button" aria-label="Уведомления">♧<i /></button>
            <button className="primary" onClick={openAdd}><span>＋</span> Добавить инструмент</button>
          </div>
        </header>

        {view === "Обзор" && (
          <>
            <section className="stats-grid">
              {stats.map((stat) => (
                <article className="stat-card" key={stat.label}>
                  <span className={`stat-icon ${stat.tone}`}>{stat.icon}</span>
                  <div><p>{stat.label}</p><strong>{stat.value}</strong><small className={stat.tone === "orange" ? "warning" : ""}>{stat.note}</small></div>
                </article>
              ))}
            </section>

            <section className="dashboard-grid">
              <article className="panel wide">
                <div className="panel-head"><div><h2>Последние перемещения</h2><p>Недавняя активность с инструментами</p></div><button className="link-button" onClick={() => setView("Перемещения")}>Вся история →</button></div>
                <div className="timeline">
                  {movements.slice(0, 4).map((item, index) => (
                    <div className="event" key={item.id}>
                      <span className={`event-icon e${index + 1}`}>{index === 1 ? "↙" : index === 3 ? "⌁" : "↗"}</span>
                      <div><strong>{item.tool}</strong><p><b>{item.from}</b><span>→</span><b>{item.to}</b></p></div>
                      <div className="event-meta"><span>{item.person}</span><small>{item.date}</small></div>
                    </div>
                  ))}
                </div>
              </article>

              <article className="panel">
                <div className="panel-head"><div><h2>По локациям</h2><p>Распределение оборудования</p></div></div>
                <div className="location-list">
                  {[
                    ["Склад А", 36, 82],
                    ["Цех №1", 29, 68],
                    ["Объект «Север»", 24, 56],
                    ["Склад Б", 21, 49],
                    ["Цех №2", 18, 42],
                  ].map(([name, count, width]) => (
                    <div key={name}><p><span>{name}</span><strong>{count}</strong></p><div><i style={{ width: `${width}%` }} /></div></div>
                  ))}
                </div>
                <button className="outline full" onClick={() => setView("Локации")}>Открыть все локации</button>
              </article>
            </section>

            <section className="panel registry">
              <div className="panel-head"><div><h2>Инвентарь</h2><p>Недавно обновлённые позиции</p></div><button className="link-button" onClick={() => setView("Инструменты")}>Весь инвентарь →</button></div>
              {renderTable(true)}
            </section>
          </>
        )}

        {view === "Инструменты" && (
          <section className="panel registry full-page">
            <div className="toolbar">
              <label className="search"><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по названию, коду или сотруднику" /></label>
              <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Фильтр статуса">
                <option>Все</option><option>Доступен</option><option>Выдан</option><option>На обслуживании</option>
              </select>
              <button className="outline" onClick={exportCsv}>⇩ Выгрузить CSV</button>
            </div>
            {renderTable()}
          </section>
        )}

        {view === "Локации" && (
          <section className="location-cards">
            {locations.map((location, index) => {
              const count = tools.filter((tool) => tool.location === location).length;
              return (
                <article className="location-card" key={location}>
                  <div className={`location-pin p${index + 1}`}>⌖</div>
                  <div><h2>{location}</h2><p>{count + [35, 20, 28, 17, 23, 8][index]} единиц оборудования</p></div>
                  <button onClick={() => { setQuery(location); setView("Инструменты"); }}>Открыть →</button>
                </article>
              );
            })}
          </section>
        )}

        {view === "Перемещения" && (
          <section className="panel history full-page">
            <div className="history-list">
              {movements.map((item, index) => (
                <div className="history-row" key={item.id}>
                  <span className={`event-icon e${(index % 4) + 1}`}>⇄</span>
                  <div><strong>{item.tool}</strong><p>{item.from} <span>→</span> {item.to}</p></div>
                  <div><strong>{item.person}</strong><small>{item.date}</small></div>
                </div>
              ))}
            </div>
          </section>
        )}

        {view === "Роли" && (
          <section className="roles-grid">
            {[
              ["Администратор", "Полный доступ", "2 сотрудника", "admin"],
              ["Кладовщик", "Выдача и возврат", "4 сотрудника", "store"],
              ["Руководитель", "Просмотр и отчёты", "6 сотрудников", "lead"],
              ["Сотрудник", "Получение инструмента", "18 сотрудников", "staff"],
            ].map(([role, access, members, tone]) => (
              <article className="role-card" key={role}>
                <span className={`role-icon ${tone}`}>♙</span>
                <h2>{role}</h2><p>{access}</p><strong>{members}</strong><button className="outline">Настроить</button>
              </article>
            ))}
          </section>
        )}
      </section>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setModal(null)}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-head"><div><h2 id="modal-title">{modal === "add" ? "Новый инструмент" : "Редактировать инструмент"}</h2><p>Заполните карточку оборудования</p></div><button aria-label="Закрыть" onClick={() => setModal(null)}>×</button></div>
            <form onSubmit={saveTool}>
              <label>Название<input name="name" required defaultValue={editing?.name} placeholder="Например, Шуруповёрт Bosch" /></label>
              <div className="form-row">
                <label>Инвентарный код<input name="code" required defaultValue={editing?.code} placeholder="ШР-001" /></label>
                <label>Категория<select name="category" defaultValue={editing?.category ?? categories[0]}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
              </div>
              <div className="form-row">
                <label>Статус<select name="status" defaultValue={editing?.status ?? "Доступен"}><option>Доступен</option><option>Выдан</option><option>На обслуживании</option></select></label>
                <label>Локация<select name="location" defaultValue={editing?.location ?? locations[0]}>{locations.map((item) => <option key={item}>{item}</option>)}</select></label>
              </div>
              <label>Ответственный<input name="assignee" defaultValue={editing?.assignee === "—" ? "" : editing?.assignee} placeholder="Фамилия и имя" /></label>
              <div className="modal-actions"><button type="button" className="outline" onClick={() => setModal(null)}>Отмена</button><button className="primary" type="submit">{modal === "add" ? "Добавить" : "Сохранить"}</button></div>
            </form>
          </section>
        </div>
      )}

      {toast && <div className="toast"><span>✓</span>{toast}</div>}
    </main>
  );
}
