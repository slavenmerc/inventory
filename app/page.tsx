"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Role = "admin" | "employee";
type View = "overview" | "items" | "locations" | "employees" | "movements" | "profile";

type User = {
  id: number;
  fullName: string;
  username: string;
  role: Role;
  createdAt?: string;
};

type Location = {
  id: number;
  name: string;
  description: string;
};

type Item = {
  id: number;
  name: string;
  inventoryCode: string;
  description: string;
  locationId: number | null;
  locationName: string | null;
  updatedAt: string;
};

type Movement = {
  id: number;
  itemId: number;
  itemName: string;
  fromLocation: string | null;
  toLocation: string | null;
  movedByName: string;
  movedAt: string;
};

type Bootstrap = {
  user: User;
  locations: Location[];
  items: Item[];
  movements: Movement[];
  users: User[];
};

type Modal =
  | { kind: "employee" }
  | { kind: "location"; location?: Location }
  | { kind: "item"; item?: Item }
  | { kind: "move"; item: Item }
  | null;

const viewMeta: Record<View, { title: string; subtitle: string }> = {
  overview: { title: "Обзор", subtitle: "Актуальное состояние инвентаря" },
  items: { title: "Предметы", subtitle: "Все инструменты и оборудование" },
  locations: { title: "Локации", subtitle: "Места хранения и использования" },
  employees: { title: "Сотрудники", subtitle: "Учётные записи и права доступа" },
  movements: { title: "Перемещения", subtitle: "История изменения расположения" },
  profile: { title: "Личный кабинет", subtitle: "Настройки вашей учётной записи" },
};

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: options?.body
      ? { "Content-Type": "application/json", ...(options.headers || {}) }
      : options?.headers,
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Не удалось выполнить действие");
  }
  return data as T;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function Home() {
  const [authState, setAuthState] = useState<"loading" | "guest" | "ready">("loading");
  const [data, setData] = useState<Bootstrap | null>(null);
  const [view, setView] = useState<View>("overview");
  const [modal, setModal] = useState<Modal>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const next = await api<Bootstrap>("/api/bootstrap");
      setData(next);
      setAuthState("ready");
    } catch {
      setData(null);
      setAuthState("guest");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await loadData();
      setModal(null);
      setNotice(success);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Произошла ошибка");
    } finally {
      setBusy(false);
    }
  };

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: form.get("username"),
          password: form.get("password"),
        }),
      });
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Не удалось войти");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    setData(null);
    setAuthState("guest");
    setView("overview");
  };

  const navigate = (next: View) => {
    setView(next);
    setMenuOpen(false);
    setQuery("");
  };

  if (authState === "loading") {
    return (
      <main className="loading-screen">
        <span className="loading-mark">I</span>
        <div className="spinner" />
      </main>
    );
  }

  if (authState === "guest" || !data) {
    return <LoginScreen onSubmit={login} busy={busy} error={error} />;
  }

  const isAdmin = data.user.role === "admin";
  const items = data.items.filter((item) => {
    const text = `${item.name} ${item.inventoryCode} ${item.locationName || ""}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  return (
    <main className="app-shell">
      <button
        className={`menu-overlay ${menuOpen ? "visible" : ""}`}
        aria-label="Закрыть меню"
        onClick={() => setMenuOpen(false)}
      />
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">I</span>
          <span>Invent<span>ory</span></span>
          <button className="mobile-close" onClick={() => setMenuOpen(false)} aria-label="Закрыть меню">×</button>
        </div>
        <nav aria-label="Основная навигация">
          <p>УПРАВЛЕНИЕ</p>
          <NavButton icon="⌂" label="Обзор" active={view === "overview"} onClick={() => navigate("overview")} />
          <NavButton icon="▤" label="Предметы" badge={data.items.length} active={view === "items"} onClick={() => navigate("items")} />
          <NavButton icon="⌖" label="Локации" badge={data.locations.length} active={view === "locations"} onClick={() => navigate("locations")} />
          <NavButton icon="⇄" label="Перемещения" active={view === "movements"} onClick={() => navigate("movements")} />
          {isAdmin && (
            <>
              <p>АДМИНИСТРИРОВАНИЕ</p>
              <NavButton icon="♙" label="Сотрудники" badge={Math.max(data.users.length - 1, 0)} active={view === "employees"} onClick={() => navigate("employees")} />
            </>
          )}
          <p>АККАУНТ</p>
          <NavButton icon="⚙" label="Личный кабинет" active={view === "profile"} onClick={() => navigate("profile")} />
        </nav>
        <div className="profile-card">
          <span className="avatar">{initials(data.user.fullName)}</span>
          <span>
            <strong>{data.user.fullName}</strong>
            <small>{isAdmin ? "Администратор" : "Сотрудник"}</small>
          </span>
          <button onClick={logout} aria-label="Выйти">↪</button>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Открыть меню">☰</button>
          <div>
            <h1>{viewMeta[view].title}</h1>
            <p>{viewMeta[view].subtitle}</p>
          </div>
          <div className="header-actions">
            {isAdmin && view === "items" && <button className="primary" onClick={() => setModal({ kind: "item" })}>＋ Добавить предмет</button>}
            {isAdmin && view === "locations" && <button className="primary" onClick={() => setModal({ kind: "location" })}>＋ Добавить локацию</button>}
            {isAdmin && view === "employees" && <button className="primary" onClick={() => setModal({ kind: "employee" })}>＋ Добавить сотрудника</button>}
          </div>
        </header>

        {view === "overview" && (
          <Overview
            data={data}
            isAdmin={isAdmin}
            onNavigate={navigate}
            onAddItem={() => setModal({ kind: "item" })}
            onAddLocation={() => setModal({ kind: "location" })}
            onAddEmployee={() => setModal({ kind: "employee" })}
          />
        )}

        {view === "items" && (
          <ItemsView
            items={items}
            allItemsCount={data.items.length}
            locations={data.locations}
            query={query}
            setQuery={setQuery}
            isAdmin={isAdmin}
            onEdit={(item) => setModal({ kind: "item", item })}
            onMove={(item) => setModal({ kind: "move", item })}
            onDelete={(item) => {
              if (!window.confirm(`Удалить «${item.name}»? История его перемещений также будет удалена.`)) return;
              void run(
                () => api("/api/items", { method: "DELETE", body: JSON.stringify({ id: item.id }) }),
                "Предмет удалён",
              );
            }}
            onAdd={() => setModal({ kind: "item" })}
          />
        )}

        {view === "locations" && (
          <LocationsView
            locations={data.locations}
            items={data.items}
            isAdmin={isAdmin}
            onEdit={(location) => setModal({ kind: "location", location })}
            onDelete={(location) => {
              if (!window.confirm(`Удалить локацию «${location.name}»? Предметы останутся без расположения.`)) return;
              void run(
                () => api("/api/locations", { method: "DELETE", body: JSON.stringify({ id: location.id }) }),
                "Локация удалена",
              );
            }}
            onAdd={() => setModal({ kind: "location" })}
          />
        )}

        {view === "employees" && isAdmin && (
          <EmployeesView
            users={data.users}
            onAdd={() => setModal({ kind: "employee" })}
            onDelete={(user) => {
              if (!window.confirm(`Удалить учётную запись ${user.fullName}?`)) return;
              void run(
                () => api("/api/users", { method: "DELETE", body: JSON.stringify({ id: user.id }) }),
                "Сотрудник удалён",
              );
            }}
          />
        )}

        {view === "movements" && <MovementsView movements={data.movements} />}
        {view === "profile" && (
          <ProfileView
            user={data.user}
            busy={busy}
            error={error}
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setBusy(true);
              setError("");
              try {
                await api("/api/me", {
                  method: "PATCH",
                  body: JSON.stringify({
                    currentPassword: form.get("currentPassword"),
                    newUsername: form.get("newUsername"),
                    newPassword: form.get("newPassword"),
                  }),
                });
                setNotice("Данные изменены. Войдите заново");
                setTimeout(() => {
                  setData(null);
                  setAuthState("guest");
                  setView("overview");
                }, 900);
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : "Не удалось сохранить");
              } finally {
                setBusy(false);
              }
            }}
          />
        )}
      </section>

      {modal && (
        <ModalShell title={modalTitle(modal)} onClose={() => { setModal(null); setError(""); }}>
          {modal.kind === "employee" && (
            <EmployeeForm
              busy={busy}
              error={error}
              onSubmit={(payload) => run(
                () => api("/api/users", { method: "POST", body: JSON.stringify(payload) }),
                "Учётная запись сотрудника создана",
              )}
            />
          )}
          {modal.kind === "location" && (
            <LocationForm
              location={modal.location}
              busy={busy}
              error={error}
              onSubmit={(payload) => run(
                () => api("/api/locations", {
                  method: modal.location ? "PATCH" : "POST",
                  body: JSON.stringify(modal.location ? { ...payload, id: modal.location.id } : payload),
                }),
                modal.location ? "Локация обновлена" : "Локация добавлена",
              )}
            />
          )}
          {modal.kind === "item" && (
            <ItemForm
              item={modal.item}
              locations={data.locations}
              busy={busy}
              error={error}
              onSubmit={(payload) => run(
                () => api("/api/items", {
                  method: modal.item ? "PATCH" : "POST",
                  body: JSON.stringify(modal.item ? { ...payload, id: modal.item.id } : payload),
                }),
                modal.item ? "Предмет обновлён" : "Предмет добавлен",
              )}
            />
          )}
          {modal.kind === "move" && (
            <MoveForm
              item={modal.item}
              locations={data.locations}
              busy={busy}
              error={error}
              onSubmit={(locationId) => run(
                () => api("/api/items", {
                  method: "PATCH",
                  body: JSON.stringify({ id: modal.item.id, locationId }),
                }),
                "Расположение обновлено",
              )}
            />
          )}
        </ModalShell>
      )}

      {notice && <div className="toast"><span>✓</span>{notice}</div>}
    </main>
  );
}

function LoginScreen({ onSubmit, busy, error }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean; error: string }) {
  return (
    <main className="login-screen">
      <section className="login-card">
        <div className="login-brand"><span className="brand-mark">I</span><strong>Invent<span>ory</span></strong></div>
        <div className="login-copy">
          <h1>Вход в систему</h1>
          <p>Введите данные вашей учётной записи</p>
        </div>
        <form onSubmit={onSubmit}>
          <label>Логин<input name="username" autoComplete="username" required autoFocus placeholder="Ваш логин" /></label>
          <label>Пароль<input name="password" type="password" autoComplete="current-password" required placeholder="Ваш пароль" /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary login-button" disabled={busy}>{busy ? "Входим…" : "Войти"}</button>
        </form>
        <p className="login-help">Учётную запись сотрудника создаёт администратор</p>
      </section>
    </main>
  );
}

function NavButton({ icon, label, badge, active, onClick }: { icon: string; label: string; badge?: number; active: boolean; onClick: () => void }) {
  return <button className={active ? "active" : ""} onClick={onClick}><span>{icon}</span>{label}{badge !== undefined && <b>{badge}</b>}</button>;
}

function Overview({
  data,
  isAdmin,
  onNavigate,
  onAddItem,
  onAddLocation,
  onAddEmployee,
}: {
  data: Bootstrap;
  isAdmin: boolean;
  onNavigate: (view: View) => void;
  onAddItem: () => void;
  onAddLocation: () => void;
  onAddEmployee: () => void;
}) {
  const unplaced = data.items.filter((item) => item.locationId === null).length;
  return (
    <>
      <section className="stats-grid">
        <Stat icon="▤" tone="blue" label="Предметов" value={data.items.length} note="Всего в реестре" />
        <Stat icon="⌖" tone="green" label="Локаций" value={data.locations.length} note="Активных мест" />
        <Stat icon="⇄" tone="violet" label="Перемещений" value={data.movements.length} note="Записано в истории" />
        <Stat icon="!" tone="orange" label="Без локации" value={unplaced} note={unplaced ? "Требуют распределения" : "Всё распределено"} />
      </section>

      {data.items.length === 0 && data.locations.length === 0 ? (
        <section className="welcome-panel">
          <span className="welcome-icon">◎</span>
          <h2>Система готова к работе</h2>
          <p>Демонстрационные данные удалены. Начните с добавления локации, затем внесите предметы и создайте учётные записи сотрудников.</p>
          {isAdmin && (
            <div className="welcome-actions">
              <button className="primary" onClick={onAddLocation}>＋ Добавить локацию</button>
              <button className="outline" onClick={onAddItem}>Добавить предмет</button>
              <button className="outline" onClick={onAddEmployee}>Добавить сотрудника</button>
            </div>
          )}
        </section>
      ) : (
        <section className="dashboard-grid">
          <article className="panel">
            <div className="panel-head"><div><h2>Последние перемещения</h2><p>Недавние изменения расположения</p></div><button className="link-button" onClick={() => onNavigate("movements")}>Вся история →</button></div>
            {data.movements.length ? (
              <div className="activity-list">
                {data.movements.slice(0, 6).map((movement) => <MovementRow movement={movement} key={movement.id} />)}
              </div>
            ) : <EmptyState icon="⇄" title="Перемещений пока нет" text="История появится после первого изменения локации." />}
          </article>
          <article className="panel">
            <div className="panel-head"><div><h2>По локациям</h2><p>Распределение предметов</p></div><button className="link-button" onClick={() => onNavigate("locations")}>Открыть →</button></div>
            {data.locations.length ? (
              <div className="location-summary">
                {data.locations.slice(0, 7).map((location) => {
                  const count = data.items.filter((item) => item.locationId === location.id).length;
                  const width = data.items.length ? Math.max(5, (count / data.items.length) * 100) : 5;
                  return <div key={location.id}><p><span>{location.name}</span><strong>{count}</strong></p><div><i style={{ width: `${width}%` }} /></div></div>;
                })}
              </div>
            ) : <EmptyState icon="⌖" title="Локаций пока нет" text="Добавьте первое место хранения." />}
          </article>
        </section>
      )}
    </>
  );
}

function Stat({ icon, tone, label, value, note }: { icon: string; tone: string; label: string; value: number; note: string }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}>{icon}</span><div><p>{label}</p><strong>{value}</strong><small>{note}</small></div></article>;
}

function ItemsView({
  items,
  allItemsCount,
  locations,
  query,
  setQuery,
  isAdmin,
  onEdit,
  onMove,
  onDelete,
  onAdd,
}: {
  items: Item[];
  allItemsCount: number;
  locations: Location[];
  query: string;
  setQuery: (value: string) => void;
  isAdmin: boolean;
  onEdit: (item: Item) => void;
  onMove: (item: Item) => void;
  onDelete: (item: Item) => void;
  onAdd: () => void;
}) {
  if (!allItemsCount) {
    return <EmptyPanel icon="▤" title="Предметов пока нет" text={isAdmin ? "Добавьте первый инструмент или оборудование в реестр." : "Администратор ещё не добавил предметы."} action={isAdmin ? onAdd : undefined} actionText="Добавить предмет" />;
  }
  return (
    <section className="panel data-panel">
      <div className="toolbar">
        <label className="search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по названию, номеру или локации" /></label>
        <span className="result-count">{items.length} из {allItemsCount}</span>
      </div>
      <div className="item-list">
        <div className="item-row item-head"><span>Предмет</span><span>Расположение</span><span>Обновлено</span><span>Действия</span></div>
        {items.map((item) => (
          <div className="item-row" key={item.id}>
            <div className="item-main"><span className="item-avatar">{item.name[0].toUpperCase()}</span><span><strong>{item.name}</strong><small>{item.inventoryCode}{item.description ? ` · ${item.description}` : ""}</small></span></div>
            <div><span className={`location-badge ${item.locationId ? "" : "unplaced"}`}>⌖ {item.locationName || "Без локации"}</span></div>
            <span className="muted">{formatDate(item.updatedAt)}</span>
            <div className="row-actions">
              <button className="move-button" onClick={() => onMove(item)}>⇄ Переместить</button>
              {isAdmin && <button aria-label={`Редактировать ${item.name}`} onClick={() => onEdit(item)}>✎</button>}
              {isAdmin && <button className="danger-action" aria-label={`Удалить ${item.name}`} onClick={() => onDelete(item)}>×</button>}
            </div>
          </div>
        ))}
      </div>
      {!items.length && <EmptyState icon="⌕" title="Ничего не найдено" text="Попробуйте изменить запрос." />}
      {!locations.length && <div className="inline-warning">Сначала добавьте локации, чтобы распределять предметы.</div>}
    </section>
  );
}

function LocationsView({ locations, items, isAdmin, onEdit, onDelete, onAdd }: { locations: Location[]; items: Item[]; isAdmin: boolean; onEdit: (location: Location) => void; onDelete: (location: Location) => void; onAdd: () => void }) {
  if (!locations.length) {
    return <EmptyPanel icon="⌖" title="Локаций пока нет" text={isAdmin ? "Создайте первое место хранения или объект." : "Администратор ещё не добавил локации."} action={isAdmin ? onAdd : undefined} actionText="Добавить локацию" />;
  }
  return (
    <section className="location-grid">
      {locations.map((location, index) => {
        const count = items.filter((item) => item.locationId === location.id).length;
        return (
          <article className="location-card" key={location.id}>
            <span className={`location-icon tone-${(index % 4) + 1}`}>⌖</span>
            <div className="location-card-head">
              <div><h2>{location.name}</h2><p>{location.description || "Описание не указано"}</p></div>
              {isAdmin && <div className="card-actions"><button onClick={() => onEdit(location)}>✎</button><button className="danger-action" onClick={() => onDelete(location)}>×</button></div>}
            </div>
            <strong>{count}</strong><small>{count === 1 ? "предмет" : "предметов"}</small>
          </article>
        );
      })}
    </section>
  );
}

function EmployeesView({ users, onAdd, onDelete }: { users: User[]; onAdd: () => void; onDelete: (user: User) => void }) {
  const employees = users.filter((user) => user.role === "employee");
  return (
    <section className="panel data-panel">
      {!employees.length ? (
        <EmptyPanel icon="♙" title="Сотрудников пока нет" text="Создайте учётную запись и передайте сотруднику его логин и пароль." action={onAdd} actionText="Добавить сотрудника" embedded />
      ) : (
        <div className="employee-list">
          {users.map((user) => (
            <div className="employee-row" key={user.id}>
              <span className="avatar large">{initials(user.fullName)}</span>
              <div><strong>{user.fullName}</strong><small>@{user.username}</small></div>
              <span className={`role-badge ${user.role}`}>{user.role === "admin" ? "Администратор" : "Сотрудник"}</span>
              <span className="muted">{user.createdAt ? `Создан ${formatDate(user.createdAt)}` : ""}</span>
              {user.role === "employee" ? <button className="delete-text" onClick={() => onDelete(user)}>Удалить</button> : <span />}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function MovementsView({ movements }: { movements: Movement[] }) {
  if (!movements.length) return <EmptyPanel icon="⇄" title="История пока пуста" text="Здесь появятся все изменения расположения предметов." />;
  return <section className="panel data-panel"><div className="activity-list roomy">{movements.map((movement) => <MovementRow movement={movement} key={movement.id} />)}</div></section>;
}

function MovementRow({ movement }: { movement: Movement }) {
  return (
    <div className="movement-row">
      <span className="movement-icon">⇄</span>
      <div><strong>{movement.itemName}</strong><p>{movement.fromLocation || "Без локации"} <span>→</span> {movement.toLocation || "Без локации"}</p></div>
      <div className="movement-meta"><strong>{movement.movedByName}</strong><small>{formatDate(movement.movedAt)}</small></div>
    </div>
  );
}

function ProfileView({ user, busy, error, onSubmit }: { user: User; busy: boolean; error: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <section className="profile-layout">
      <article className="profile-summary panel">
        <span className="avatar profile-avatar">{initials(user.fullName)}</span>
        <h2>{user.fullName}</h2>
        <p>@{user.username}</p>
        <span className={`role-badge ${user.role}`}>{user.role === "admin" ? "Администратор" : "Сотрудник"}</span>
      </article>
      <article className="profile-form panel">
        <div className="panel-head"><div><h2>Изменить данные входа</h2><p>После сохранения потребуется войти заново</p></div></div>
        <form onSubmit={onSubmit}>
          <label>Текущий пароль<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
          <label>Новый логин<input name="newUsername" autoComplete="username" placeholder={user.username} /></label>
          <label>Новый пароль<input name="newPassword" type="password" autoComplete="new-password" placeholder="Минимум 8 символов" /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? "Сохраняем…" : "Сохранить изменения"}</button>
        </form>
      </article>
    </section>
  );
}

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-head"><div><h2 id="modal-title">{title}</h2><p>Заполните обязательные поля</p></div><button onClick={onClose} aria-label="Закрыть">×</button></div>
        {children}
      </section>
    </div>
  );
}

function EmployeeForm({ busy, error, onSubmit }: { busy: boolean; error: string; onSubmit: (payload: Record<string, string>) => void }) {
  return <DataForm busy={busy} error={error} submitText="Создать сотрудника" onSubmit={(form) => onSubmit({ fullName: String(form.get("fullName")), username: String(form.get("username")), password: String(form.get("password")) })}>
    <label>Имя и фамилия<input name="fullName" required autoFocus placeholder="Имя Фамилия" /></label>
    <label>Логин<input name="username" required autoComplete="off" placeholder="Не менее 4 символов" /></label>
    <label>Временный пароль<input name="password" type="password" required autoComplete="new-password" placeholder="Не менее 8 символов" /></label>
    <p className="form-hint">Передайте логин и пароль сотруднику лично. Позже он сможет изменить их в личном кабинете.</p>
  </DataForm>;
}

function LocationForm({ location, busy, error, onSubmit }: { location?: Location; busy: boolean; error: string; onSubmit: (payload: Record<string, string>) => void }) {
  return <DataForm busy={busy} error={error} submitText={location ? "Сохранить" : "Добавить локацию"} onSubmit={(form) => onSubmit({ name: String(form.get("name")), description: String(form.get("description")) })}>
    <label>Название<input name="name" required autoFocus defaultValue={location?.name} placeholder="Например, Основной склад" /></label>
    <label>Описание<textarea name="description" defaultValue={location?.description} placeholder="Адрес, цех или примечание" /></label>
  </DataForm>;
}

function ItemForm({ item, locations, busy, error, onSubmit }: { item?: Item; locations: Location[]; busy: boolean; error: string; onSubmit: (payload: Record<string, string | null>) => void }) {
  return <DataForm busy={busy} error={error} submitText={item ? "Сохранить" : "Добавить предмет"} onSubmit={(form) => onSubmit({ name: String(form.get("name")), inventoryCode: String(form.get("inventoryCode")), description: String(form.get("description")), locationId: String(form.get("locationId")) || null })}>
    <label>Название<input name="name" required autoFocus defaultValue={item?.name} placeholder="Название инструмента или оборудования" /></label>
    <div className="form-row">
      <label>Инвентарный номер<input name="inventoryCode" required defaultValue={item?.inventoryCode} placeholder="Например, ИНВ-001" /></label>
      <label>Локация<select name="locationId" defaultValue={item?.locationId ?? ""}><option value="">Без локации</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
    </div>
    <label>Описание<textarea name="description" defaultValue={item?.description} placeholder="Модель, состояние или примечание" /></label>
  </DataForm>;
}

function MoveForm({ item, locations, busy, error, onSubmit }: { item: Item; locations: Location[]; busy: boolean; error: string; onSubmit: (locationId: string | null) => void }) {
  return <DataForm busy={busy} error={error} submitText="Подтвердить перемещение" onSubmit={(form) => onSubmit(String(form.get("locationId")) || null)}>
    <div className="moving-item"><span className="item-avatar">{item.name[0].toUpperCase()}</span><div><strong>{item.name}</strong><small>Сейчас: {item.locationName || "Без локации"}</small></div></div>
    <label>Новое расположение<select name="locationId" required defaultValue=""><option value="" disabled>Выберите локацию</option>{locations.filter((location) => location.id !== item.locationId).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
    {!locations.length && <p className="form-error">Администратор ещё не добавил локации.</p>}
  </DataForm>;
}

function DataForm({ children, busy, error, submitText, onSubmit }: { children: React.ReactNode; busy: boolean; error: string; submitText: string; onSubmit: (form: FormData) => void }) {
  return <form className="data-form" onSubmit={(event) => { event.preventDefault(); onSubmit(new FormData(event.currentTarget)); }}>
    {children}
    {error && <p className="form-error">{error}</p>}
    <div className="modal-actions"><button className="primary" disabled={busy}>{busy ? "Сохраняем…" : submitText}</button></div>
  </form>;
}

function EmptyPanel({ icon, title, text, action, actionText, embedded = false }: { icon: string; title: string; text: string; action?: () => void; actionText?: string; embedded?: boolean }) {
  const content = <EmptyState icon={icon} title={title} text={text} action={action} actionText={actionText} />;
  return embedded ? content : <section className="panel empty-panel">{content}</section>;
}

function EmptyState({ icon, title, text, action, actionText }: { icon: string; title: string; text: string; action?: () => void; actionText?: string }) {
  return <div className="empty-state"><span>{icon}</span><h3>{title}</h3><p>{text}</p>{action && <button className="primary" onClick={action}>＋ {actionText}</button>}</div>;
}

function modalTitle(modal: Exclude<Modal, null>) {
  if (modal.kind === "employee") return "Новый сотрудник";
  if (modal.kind === "location") return modal.location ? "Изменить локацию" : "Новая локация";
  if (modal.kind === "item") return modal.item ? "Изменить предмет" : "Новый предмет";
  return "Переместить предмет";
}
