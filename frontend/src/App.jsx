import React, { useCallback, useEffect, useState } from 'react';
import {
  createTask,
  deleteTask,
  fetchStats,
  fetchTasks,
  toggleTaskComplete,
  updateTask,
  updateTaskStatus
} from './api';

const FILTERS = [
  { key: 'all', label: 'Tất cả công việc' },
  { key: 'incomplete', label: 'Chưa hoàn thành' },
  { key: 'completed', label: 'Đã hoàn thành' },
  { key: 'high', label: 'Ưu tiên cao' },
  { key: 'overdue', label: 'Đã quá hạn' }
];

const STATUS_COLUMNS = [
  { key: 'todo', label: 'To Do', badgeClass: 'col-badge-todo' },
  { key: 'inprogress', label: 'In Progress', badgeClass: 'col-badge-inprogress' },
  { key: 'completed', label: 'Completed', badgeClass: 'col-badge-done' },
  { key: 'overdue', label: 'Overdue', badgeClass: 'col-badge-overdue' }
];

const STATUS_LABELS = {
  todo: 'To Do',
  inprogress: 'In Progress',
  completed: 'Completed',
  overdue: 'Overdue'
};

const PRIORITY_LABELS = {
  Low: 'Low',
  Medium: 'Medium',
  High: 'High'
};

function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function toInputDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

function getTaskStatus(task) {
  if (task.status && STATUS_LABELS[task.status]) {
    return task.status;
  }
  if (task.isCompleted) return 'completed';
  if (new Date(task.deadline) < new Date()) return 'overdue';
  return 'todo';
}

function isTaskOverdue(task) {
  const status = getTaskStatus(task);
  if (status === 'completed' || task.isCompleted) return false;
  return status === 'overdue' || new Date(task.deadline) < new Date();
}

const EMPTY_FORM = {
  title: '',
  description: '',
  deadline: toInputDate(new Date(Date.now() + 3 * 86400000)),
  priority: 'Medium',
  status: 'todo'
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({ total: 0, completed: 0, incomplete: 0, overdue: 0 });
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('board'); // 'board' | 'list'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Drag & Drop state
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);

  // Modal state for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modal state for Delete confirmation
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tasksRes, statsRes] = await Promise.all([
        fetchTasks(activeFilter, searchTerm),
        fetchStats()
      ]);
      setTasks(tasksRes.data || []);
      setStats(statsRes);
    } catch (err) {
      setError(err.message || 'Không thể tải dữ liệu từ server.');
    } finally {
      setLoading(false);
    }
  }, [activeFilter, searchTerm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = (defaultStatus = 'todo') => {
    setEditingTask(null);
    setFormData({
      ...EMPTY_FORM,
      status: defaultStatus,
      deadline: toInputDate(new Date(Date.now() + 3 * 86400000))
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setFormData({
      title: task.title || '',
      description: task.description || '',
      deadline: toInputDate(task.deadline),
      priority: task.priority || 'Medium',
      status: getTaskStatus(task)
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const closeFormModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
    setFormError('');
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFormError('Vui lòng nhập tên công việc.');
      return;
    }
    if (!formData.deadline) {
      setFormError('Vui lòng chọn hạn hoàn thành.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        deadline: new Date(`${formData.deadline}T23:59:59`).toISOString(),
        priority: formData.priority,
        status: formData.status
      };

      if (editingTask) {
        await updateTask(editingTask._id || editingTask.id, payload);
        showToast('Cập nhật công việc thành công!');
      } else {
        await createTask(payload);
        showToast('Thêm công việc mới thành công!');
      }

      closeFormModal();
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Có lỗi xảy ra khi lưu công việc.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComplete = async (task) => {
    try {
      const res = await toggleTaskComplete(task._id || task.id);
      showToast(res.message || 'Đã cập nhật trạng thái công việc!');
      await loadData();
    } catch (err) {
      setError(err.message || 'Không thể cập nhật trạng thái.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    try {
      await deleteTask(taskToDelete._id || taskToDelete.id);
      showToast('Đã xóa công việc khỏi hệ thống!');
      setTaskToDelete(null);
      await loadData();
    } catch (err) {
      setError(err.message || 'Không thể xóa công việc.');
    } finally {
      setDeleting(false);
    }
  };

  // Kanban Drag & Drop handlers
  const handleDragStart = (e, task) => {
    const id = task._id || task.id;
    setDraggedTaskId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (e, colKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colKey) {
      setDragOverColumn(colKey);
    }
  };

  const handleDragLeave = (e, colKey) => {
    if (!e.currentTarget.contains(e.relatedTarget) && dragOverColumn === colKey) {
      setDragOverColumn(null);
    }
  };

  const handleDrop = async (e, targetStatus) => {
    e.preventDefault();
    const taskId = draggedTaskId || e.dataTransfer.getData('text/plain');
    setDraggedTaskId(null);
    setDragOverColumn(null);

    if (!taskId) return;

    const movingTask = tasks.find((t) => (t._id || t.id) === taskId);
    if (!movingTask) return;

    const currentStatus = getTaskStatus(movingTask);
    if (currentStatus === targetStatus) return;

    // Optimistic UI update
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((t) =>
        (t._id || t.id) === taskId
          ? { ...t, status: targetStatus, isCompleted: targetStatus === 'completed' }
          : t
      )
    );

    try {
      await updateTaskStatus(taskId, targetStatus);
      showToast(`Đã chuyển "${movingTask.title}" sang ${STATUS_LABELS[targetStatus]}`);
      const statsRes = await fetchStats();
      setStats(statsRes);
      if (activeFilter !== 'all') {
        await loadData();
      }
    } catch (err) {
      setTasks(previousTasks);
      setError(err.message || 'Không thể cập nhật trạng thái công việc.');
    }
  };

  const boardColumns = STATUS_COLUMNS.map((col) => ({
    ...col,
    items: tasks.filter((t) => getTaskStatus(t) === col.key)
  }));

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">A</div>
          <div>
            <div className="brand-name">Atlas</div>
            <div className="brand-sub">Todo Management</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-title">BỘ LỌC CÔNG VIỆC</div>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`nav-item ${activeFilter === f.key ? 'active' : ''}`}
              onClick={() => setActiveFilter(f.key)}
            >
              <span>{f.label}</span>
              <span className="nav-count">
                {f.key === 'all' && stats.total}
                {f.key === 'completed' && stats.completed}
                {f.key === 'incomplete' && stats.incomplete}
                {f.key === 'overdue' && stats.overdue}
                {f.key === 'high' && '★'}
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="progress-label">
            <span>Tiến độ hoàn thành</span>
            <strong>
              {stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}%
            </strong>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${stats.total > 0 ? (stats.completed / stats.total) * 100 : 0}%`
              }}
            />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {/* Top Bar */}
        <header className="topbar">
          <div className="search-box">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Tìm kiếm theo tên hoặc mô tả công việc..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="clear-search" onClick={() => setSearchTerm('')}>
                ✕
              </button>
            )}
          </div>

          <button className="btn btn-primary" onClick={() => openCreateModal('todo')}>
            + Create New Task
          </button>
        </header>

        {/* Page Title & View Switch */}
        <div className="page-header">
          <div>
            <h1>My Tasks</h1>
            <p className="page-subtitle">
              Kéo thả thẻ công việc giữa các cột để cập nhật trạng thái nhanh
            </p>
          </div>

          <div className="view-switch">
            <button
              className={`switch-btn ${viewMode === 'board' ? 'active' : ''}`}
              onClick={() => setViewMode('board')}
            >
              ▦ Bảng Kanban
            </button>
            <button
              className={`switch-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              ☰ Danh sách
            </button>
          </div>
        </div>

        {/* Statistics Cards (Chức năng 7) */}
        <section className="stats-grid">
          <div className="stat-card stat-total" onClick={() => setActiveFilter('all')}>
            <div className="stat-label">Tổng số công việc</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-card stat-completed" onClick={() => setActiveFilter('completed')}>
            <div className="stat-label">Đã hoàn thành</div>
            <div className="stat-value">{stats.completed}</div>
          </div>
          <div className="stat-card stat-incomplete" onClick={() => setActiveFilter('incomplete')}>
            <div className="stat-label">Chưa hoàn thành</div>
            <div className="stat-value">{stats.incomplete}</div>
          </div>
          <div className="stat-card stat-overdue" onClick={() => setActiveFilter('overdue')}>
            <div className="stat-label">Đã quá hạn</div>
            <div className="stat-value">{stats.overdue}</div>
          </div>
        </section>

        {/* Filter Pills (Chức năng 6) */}
        <section className="filter-bar">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`filter-pill ${activeFilter === f.key ? 'active' : ''}`}
              onClick={() => setActiveFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </section>

        {/* Error Banner */}
        {error && (
          <div className="alert-error">
            <span>⚠️ {error}</span>
            <button className="btn btn-sm" onClick={loadData}>
              Thử lại
            </button>
          </div>
        )}

        {/* Task Board / List */}
        {loading ? (
          <div className="empty-state">Đang tải danh sách công việc...</div>
        ) : viewMode === 'board' ? (
          <section className="kanban-board">
            {boardColumns.map((col) => (
              <div
                key={col.key}
                className={`kanban-column ${dragOverColumn === col.key ? 'kanban-column-over' : ''}`}
                onDragOver={(e) => handleDragOver(e, col.key)}
                onDragLeave={(e) => handleDragLeave(e, col.key)}
                onDrop={(e) => handleDrop(e, col.key)}
              >
                <div className="kanban-col-header">
                  <div className="kanban-col-title-group">
                    <span className={`col-pill ${col.badgeClass}`}>{col.label}</span>
                    <span className="col-count">{col.items.length}</span>
                  </div>
                  <button
                    className="col-add-btn"
                    onClick={() => openCreateModal(col.key)}
                    title={`Thêm task vào ${col.label}`}
                  >
                    +
                  </button>
                </div>

                <div className="kanban-cards">
                  {col.items.length === 0 ? (
                    <div className="kanban-empty">Kéo thả công việc vào đây</div>
                  ) : (
                    col.items.map((task) => {
                      const taskId = task._id || task.id;
                      const overdue = isTaskOverdue(task);
                      const isDragging = draggedTaskId === taskId;
                      return (
                        <div
                          key={taskId}
                          draggable
                          onDragStart={(e) => handleDragStart(e, task)}
                          onDragEnd={handleDragEnd}
                          className={`kanban-card ${task.isCompleted ? 'card-done' : ''} ${isDragging ? 'card-dragging' : ''}`}
                        >
                          <div className="kanban-card-top">
                            <label className="checkbox-inline">
                              <input
                                type="checkbox"
                                className="task-checkbox"
                                checked={task.isCompleted}
                                onChange={() => handleToggleComplete(task)}
                              />
                              <span className="kanban-card-title">{task.title}</span>
                            </label>
                          </div>

                          {task.description && (
                            <p className="kanban-card-desc">{task.description}</p>
                          )}

                          <div className="kanban-card-meta">
                            <span className={overdue ? 'text-overdue' : ''}>
                              📅 {formatDate(task.deadline)}
                            </span>
                            <span
                              className={`priority-badge priority-${task.priority.toLowerCase()}`}
                            >
                              {PRIORITY_LABELS[task.priority] || task.priority}
                            </span>
                          </div>

                          <div className="kanban-card-footer">
                            <span className="created-text">
                              Tạo: {formatDate(task.createdAt)}
                            </span>
                            <div className="card-actions">
                              <button
                                className="btn-icon"
                                onClick={() => openEditModal(task)}
                                title="Chỉnh sửa"
                              >
                                ✏️
                              </button>
                              <button
                                className="btn-icon btn-icon-danger"
                                onClick={() => setTaskToDelete(task)}
                                title="Xóa"
                              >
                                🗑️
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </section>
        ) : tasks.length === 0 ? (
          <div className="empty-state">
            <p>Chưa có công việc nào phù hợp với bộ lọc hiện tại.</p>
            <button className="btn btn-primary" onClick={() => openCreateModal('todo')}>
              + Tạo công việc đầu tiên
            </button>
          </div>
        ) : (
          <section className="task-table-wrap">
            <table className="task-table">
              <thead>
                <tr>
                  <th style={{ width: '48px' }}>Xong</th>
                  <th>Tên công việc &amp; Mô tả</th>
                  <th>Ngày tạo</th>
                  <th>Hạn hoàn thành</th>
                  <th>Ưu tiên</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const status = getTaskStatus(task);
                  const overdue = isTaskOverdue(task);
                  return (
                    <tr
                      key={task._id || task.id}
                      className={task.isCompleted ? 'row-completed' : ''}
                    >
                      <td>
                        <input
                          type="checkbox"
                          className="task-checkbox"
                          checked={task.isCompleted}
                          onChange={() => handleToggleComplete(task)}
                          title={
                            task.isCompleted
                              ? 'Chuyển sang chưa hoàn thành'
                              : 'Đánh dấu hoàn thành'
                          }
                        />
                      </td>
                      <td>
                        <div className="task-title-cell">{task.title}</div>
                        {task.description && (
                          <div className="task-desc-cell">{task.description}</div>
                        )}
                      </td>
                      <td className="date-cell">{formatDate(task.createdAt)}</td>
                      <td className={`date-cell ${overdue ? 'text-overdue' : ''}`}>
                        {formatDate(task.deadline)}
                        {overdue && <span className="overdue-tag">Quá hạn</span>}
                      </td>
                      <td>
                        <span className={`priority-badge priority-${task.priority.toLowerCase()}`}>
                          {PRIORITY_LABELS[task.priority] || task.priority}
                        </span>
                      </td>
                      <td>
                        <span className={`status-badge status-${status}`}>
                          {STATUS_LABELS[status]}
                        </span>
                      </td>
                      <td className="actions-cell">
                        <button
                          className="btn-icon"
                          onClick={() => openEditModal(task)}
                          title="Chỉnh sửa"
                        >
                          ✏️
                        </button>
                        <button
                          className="btn-icon btn-icon-danger"
                          onClick={() => setTaskToDelete(task)}
                          title="Xóa công việc"
                        >
                          🗑️
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </main>

      {/* Modal Thêm / Cập nhật công việc (Chức năng 1 & 3) */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={closeFormModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingTask ? 'Cập nhật công việc' : 'Thêm công việc mới'}</h2>
              <button className="modal-close" onClick={closeFormModal}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="modal-form">
              {formError && <div className="form-error">{formError}</div>}

              <div className="form-group">
                <label htmlFor="title">
                  Tên công việc <span className="required">*</span>
                </label>
                <input
                  id="title"
                  type="text"
                  placeholder="Ví dụ: Hoàn thành báo cáo sprint 1"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">Mô tả công việc</label>
                <textarea
                  id="description"
                  rows={3}
                  placeholder="Nhập nội dung chi tiết công việc..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="deadline">
                    Hạn hoàn thành <span className="required">*</span>
                  </label>
                  <input
                    id="deadline"
                    type="date"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="priority">Mức độ ưu tiên</label>
                  <select
                    id="priority"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  >
                    <option value="Low">Low (Thấp)</option>
                    <option value="Medium">Medium (Trung bình)</option>
                    <option value="High">High (Cao)</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="status">Trạng thái công việc</label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  <option value="todo">To Do</option>
                  <option value="inprogress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={closeFormModal}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting
                    ? 'Đang lưu...'
                    : editingTask
                      ? 'Lưu thay đổi'
                      : 'Thêm công việc'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal xác nhận xóa công việc (Chức năng 4) */}
      {taskToDelete && (
        <div className="modal-overlay" onClick={() => setTaskToDelete(null)}>
          <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Xác nhận xóa công việc</h2>
              <button className="modal-close" onClick={() => setTaskToDelete(null)}>
                ✕
              </button>
            </div>
            <p className="confirm-text">
              Bạn có chắc chắn muốn xóa công việc{' '}
              <strong>&ldquo;{taskToDelete.title}&rdquo;</strong> không? Hành động này không thể
              hoàn tác.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setTaskToDelete(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
