// ===== DOM =====
const inputBox = document.getElementById('inputBox');
const dueDateInput = document.getElementById('dueDate');
const addBtn = document.getElementById('addBtn');
const todoList = document.getElementById('todoList');
const emptyState = document.getElementById('emptyState');
const themeToggle = document.getElementById('themeToggle');
const filterChips = document.querySelectorAll('.chip');
const clearCompletedBtn = document.getElementById('clearCompleted');
const clearAllBtn = document.getElementById('clearAll');

// ===== Model (LocalStorage) =====
const STORAGE_KEY = 'todos_v2';

function readTodos() {
  const raw = localStorage.getItem(STORAGE_KEY);
  try {
    if (!raw) return migrateV1();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}

function writeTodos(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function migrateV1() {
  // Migrate from string[] at 'todos' (v1) to object[] at 'todos_v2'
  const legacy = localStorage.getItem('todos');
  if (!legacy) return [];
  try {
    const arr = JSON.parse(legacy);
    if (!Array.isArray(arr)) return [];
    const migrated = arr.map((text, i) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : 'id_' + Date.now() + '_' + i,
      text,
      completed: false,
      due: null
    }));
    writeTodos(migrated);
    // Optionally keep old key for safety; comment line below to remove it:
    // localStorage.removeItem('todos');
    return migrated;
  } catch {
    return [];
  }
}

// ===== State =====
let todos = readTodos();
let currentFilter = 'all';

// ===== Utilities =====
function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function isOverdue(todo) {
  if (!todo.due || todo.completed) return false;
  const today = new Date(); today.setHours(0,0,0,0);
  const due = new Date(todo.due + 'T00:00:00');
  return due < today;
}
function isToday(todo) {
  if (!todo.due) return false;
  const today = new Date().toISOString().slice(0,10);
  return todo.due === today;
}

// ===== Rendering =====
function render() {
  // Filter
  let filtered = todos;
  switch (currentFilter) {
    case 'active': filtered = todos.filter(t => !t.completed); break;
    case 'completed': filtered = todos.filter(t => t.completed); break;
    case 'overdue': filtered = todos.filter(t => isOverdue(t)); break;
  }

  // Empty state
  emptyState.classList.toggle('hidden', filtered.length !== 0);

  // Clear old
  todoList.innerHTML = '';

  // Render items
  for (const todo of filtered) {
    const li = document.createElement('li');
    li.draggable = true;
    li.dataset.id = todo.id;
    li.classList.toggle('completed', todo.completed);

    // Checkbox
    const checkbox = document.createElement('div');
    checkbox.className = 'checkbox' + (todo.completed ? ' checked' : '');
    checkbox.innerHTML = '<span class="tick">✓</span>';
    checkbox.addEventListener('click', () => {
      todo.completed = !todo.completed;
      writeTodos(todos);
      render();
    });

    // Body
    const body = document.createElement('div');
    body.className = 'item-body';

    const p = document.createElement('p');
    p.className = 'item-text';
    p.textContent = todo.text;
    body.appendChild(p);

    const meta = document.createElement('div');
    meta.className = 'item-meta';
    if (todo.due) {
      const badge = document.createElement('span');
      badge.className = 'badge ' + (isOverdue(todo) ? 'overdue' : isToday(todo) ? 'today' : '');
      badge.textContent = isOverdue(todo) ? `Overdue • ${todo.due}` :
                          isToday(todo) ? `Due Today • ${todo.due}` :
                          `Due • ${todo.due}`;
      meta.appendChild(badge);
    }
    const status = document.createElement('span');
    status.className = 'badge';
    status.textContent = todo.completed ? 'Completed' : 'Open';
    meta.appendChild(status);
    body.appendChild(meta);

    // Actions
    const actions = document.createElement('div');
    actions.className = 'actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn edit';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => beginEdit(todo));
    actions.appendChild(editBtn);

    const delBtn = document.createElement('button');
    delBtn.className = 'btn delete';
    delBtn.textContent = 'Remove';
    delBtn.addEventListener('click', () => removeTodo(todo.id));
    actions.appendChild(delBtn);

    li.appendChild(checkbox);
    li.appendChild(body);
    li.appendChild(actions);

    // Drag events
    li.addEventListener('dragstart', onDragStart);
    li.addEventListener('dragover', onDragOver);
    li.addEventListener('drop', onDrop);
    li.addEventListener('dragend', onDragEnd);

    todoList.appendChild(li);
  }
}

// ===== CRUD =====
function addTodo() {
  const text = inputBox.value.trim();
  if (!text) return;
  const due = formatDate(dueDateInput.value);
  const todo = {
    id: crypto.randomUUID ? crypto.randomUUID() : 'id_' + Date.now(),
    text,
    completed: false,
    due
  };
  todos.push(todo);
  writeTodos(todos);
  inputBox.value = '';
  dueDateInput.value = '';
  render();
}

function beginEdit(todo) {
  // Prefill fields
  inputBox.value = todo.text;
  dueDateInput.value = todo.due || '';
  inputBox.focus();

  addBtn.textContent = 'Save';
  addBtn.dataset.mode = 'edit';
  addBtn.dataset.editId = todo.id;
}

function saveEdit() {
  const id = addBtn.dataset.editId;
  const text = inputBox.value.trim();
  const due = formatDate(dueDateInput.value);
  const idx = todos.findIndex(t => t.id === id);
  if (idx !== -1 && text) {
    todos[idx].text = text;
    todos[idx].due = due;
    writeTodos(todos);
  }
  // reset
  addBtn.textContent = 'Add';
  addBtn.dataset.mode = 'add';
  addBtn.removeAttribute('data-edit-id');
  inputBox.value = '';
  dueDateInput.value = '';
  render();
}

function removeTodo(id) {
  todos = todos.filter(t => t.id !== id);
  writeTodos(todos);
  render();
}

function clearCompleted() {
  todos = todos.filter(t => !t.completed);
  writeTodos(todos);
  render();
}

function clearAll() {
  if (!confirm('Clear all tasks?')) return;
  todos = [];
  writeTodos(todos);
  render();
}

// ===== Drag & Drop Reorder =====
let dragId = null;

function onDragStart(e) {
  dragId = e.currentTarget.dataset.id;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function onDragOver(e) {
  e.preventDefault(); // allow drop
  const dragging = document.querySelector('li.dragging');
  const afterElement = getDragAfterElement(todoList, e.clientY);
  if (afterElement == null) {
    todoList.appendChild(dragging);
  } else {
    todoList.insertBefore(dragging, afterElement);
  }
}

function onDrop(e) {
  e.preventDefault();
}

function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  // Recalculate order based on DOM
  const newOrderIds = Array.from(todoList.querySelectorAll('li')).map(li => li.dataset.id);
  todos.sort((a, b) => newOrderIds.indexOf(a.id) - newOrderIds.indexOf(b.id));
  writeTodos(todos);
  render();
}

function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('li:not(.dragging)')];

  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) {
      return { offset, element: child };
    } else {
      return closest;
    }
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}

// ===== Filters =====
filterChips.forEach(chip => {
  chip.addEventListener('click', () => {
    filterChips.forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentFilter = chip.dataset.filter;
    render();
  });
});

// ===== Theme =====
document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark') {
    document.body.classList.add('dark');
    themeToggle.querySelector('.icon').textContent = '☀︎';
  }
});

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
  themeToggle.querySelector('.icon').textContent = isDark ? '☀︎' : '⏾';
});

// ===== Events =====
addBtn.addEventListener('click', () => {
  if (addBtn.dataset.mode === 'edit') {
    saveEdit();
  } else {
    addTodo();
  }
});
inputBox.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    if (addBtn.dataset.mode === 'edit') saveEdit();
    else addTodo();
  }
});

clearCompletedBtn.addEventListener('click', clearCompleted);
clearAllBtn.addEventListener('click', clearAll);

// Initial render
render();
