const express = require('express');
const mongoose = require('mongoose');
const Task = require('../models/Task');

const router = express.Router();

const VALID_PRIORITIES = ['Low', 'Medium', 'High'];
const VALID_STATUSES = ['todo', 'inprogress', 'completed', 'overdue'];

function resolveTaskStatus(task) {
  if (task.status && VALID_STATUSES.includes(task.status)) {
    return task.status;
  }
  if (task.isCompleted) return 'completed';
  if (new Date(task.deadline) < new Date()) return 'overdue';
  return 'todo';
}

// Chức năng 7: Thống kê công việc
// GET /api/tasks/stats
router.get('/stats', async (req, res) => {
  try {
    const now = new Date();
    const [total, completed, incomplete, overdue] = await Promise.all([
      Task.countDocuments(),
      Task.countDocuments({
        $or: [{ isCompleted: true }, { status: 'completed' }]
      }),
      Task.countDocuments({
        isCompleted: false,
        status: { $ne: 'completed' }
      }),
      Task.countDocuments({
        isCompleted: false,
        status: { $ne: 'completed' },
        $or: [{ status: 'overdue' }, { deadline: { $lt: now } }]
      })
    ]);

    return res.status(200).json({
      total,
      completed,
      incomplete,
      overdue
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi thống kê công việc',
      error: error.message
    });
  }
});

// Chức năng 2 & 6: Lấy danh sách công việc & lọc công việc
// GET /api/tasks?filter=all|completed|incomplete|high|overdue|todo|inprogress&search=...
router.get('/', async (req, res) => {
  try {
    const { filter = 'all', search = '' } = req.query;
    const query = {};
    const now = new Date();

    switch (filter) {
      case 'completed':
        query.$or = [{ isCompleted: true }, { status: 'completed' }];
        break;
      case 'incomplete':
        query.isCompleted = false;
        query.status = { $ne: 'completed' };
        break;
      case 'high':
        query.priority = 'High';
        break;
      case 'overdue':
        query.isCompleted = false;
        query.status = { $ne: 'completed' };
        query.$or = [{ status: 'overdue' }, { deadline: { $lt: now } }];
        break;
      case 'todo':
        query.status = 'todo';
        break;
      case 'inprogress':
        query.status = 'inprogress';
        break;
      case 'all':
      default:
        break;
    }

    if (search.trim() !== '') {
      const searchCondition = {
        $or: [
          { title: { $regex: search.trim(), $options: 'i' } },
          { description: { $regex: search.trim(), $options: 'i' } }
        ]
      };
      if (query.$or) {
        query.$and = [{ $or: query.$or }, searchCondition];
        delete query.$or;
      } else {
        Object.assign(query, searchCondition);
      }
    }

    const rawTasks = await Task.find(query).sort({ createdAt: -1 });
    const tasks = rawTasks.map((t) => {
      const obj = t.toJSON();
      obj.status = resolveTaskStatus(obj);
      return obj;
    });

    return res.status(200).json({
      total: tasks.length,
      data: tasks
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi lấy danh sách công việc',
      error: error.message
    });
  }
});

// Lấy chi tiết 1 công việc theo id
// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Mã công việc không hợp lệ' });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ message: 'Không tìm thấy công việc' });
    }

    const obj = task.toJSON();
    obj.status = resolveTaskStatus(obj);
    return res.status(200).json(obj);
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi lấy chi tiết công việc',
      error: error.message
    });
  }
});

// Chức năng 1: Thêm công việc mới
// POST /api/tasks
router.post('/', async (req, res) => {
  try {
    const { title, description = '', deadline, priority = 'Medium', status } = req.body;

    if (!title || title.trim() === '') {
      return res.status(400).json({ message: 'Tên công việc không được để trống' });
    }

    if (!deadline || Number.isNaN(new Date(deadline).getTime())) {
      return res.status(400).json({ message: 'Ngày hết hạn không hợp lệ' });
    }

    if (!VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        message: 'Mức độ ưu tiên không hợp lệ (chỉ chấp nhận Low, Medium, High)'
      });
    }

    const deadlineDate = new Date(deadline);
    let taskStatus = 'todo';
    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          message: 'Trạng thái không hợp lệ (chỉ chấp nhận todo, inprogress, completed, overdue)'
        });
      }
      taskStatus = status;
    } else if (deadlineDate < new Date()) {
      taskStatus = 'overdue';
    }

    const newTask = await Task.create({
      title: title.trim(),
      description: description.trim(),
      deadline: deadlineDate,
      priority,
      status: taskStatus,
      isCompleted: taskStatus === 'completed'
    });

    return res.status(201).json({
      message: 'Thêm công việc thành công',
      data: newTask
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi thêm công việc',
      error: error.message
    });
  }
});

// Chức năng 3: Cập nhật công việc
// PUT /api/tasks/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Mã công việc không hợp lệ' });
    }

    const { title, description, deadline, priority, status, isCompleted } = req.body;
    const updateData = {};

    if (title !== undefined) {
      if (title.trim() === '') {
        return res.status(400).json({ message: 'Tên công việc không được để trống' });
      }
      updateData.title = title.trim();
    }

    if (description !== undefined) {
      updateData.description = description.trim();
    }

    if (deadline !== undefined) {
      if (Number.isNaN(new Date(deadline).getTime())) {
        return res.status(400).json({ message: 'Hạn hoàn thành không hợp lệ' });
      }
      updateData.deadline = new Date(deadline);
    }

    if (priority !== undefined) {
      if (!VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          message: 'Mức độ ưu tiên không hợp lệ (chỉ chấp nhận Low, Medium, High)'
        });
      }
      updateData.priority = priority;
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          message: 'Trạng thái không hợp lệ (chỉ chấp nhận todo, inprogress, completed, overdue)'
        });
      }
      updateData.status = status;
      updateData.isCompleted = status === 'completed';
    } else if (isCompleted !== undefined) {
      updateData.isCompleted = Boolean(isCompleted);
      updateData.status = updateData.isCompleted ? 'completed' : 'todo';
    }

    const updatedTask = await Task.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true
    });

    if (!updatedTask) {
      return res.status(404).json({ message: 'Không tìm thấy công việc để cập nhật' });
    }

    return res.status(200).json({
      message: 'Cập nhật công việc thành công',
      data: updatedTask
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi cập nhật công việc',
      error: error.message
    });
  }
});

// Cập nhật trạng thái công việc (kéo thả Kanban)
// PATCH /api/tasks/:id/status
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Mã công việc không hợp lệ' });
    }

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        message: 'Trạng thái không hợp lệ (chỉ chấp nhận todo, inprogress, completed, overdue)'
      });
    }

    const updatedTask = await Task.findByIdAndUpdate(
      id,
      {
        status,
        isCompleted: status === 'completed'
      },
      { new: true, runValidators: true }
    );

    if (!updatedTask) {
      return res.status(404).json({ message: 'Không tìm thấy công việc' });
    }

    return res.status(200).json({
      message: 'Đã cập nhật trạng thái công việc',
      data: updatedTask
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi cập nhật trạng thái công việc',
      error: error.message
    });
  }
});

// Chức năng 5: Đánh dấu hoàn thành / chưa hoàn thành
// PATCH /api/tasks/:id/toggle
router.patch('/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Mã công việc không hợp lệ' });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ message: 'Không tìm thấy công việc' });
    }

    task.isCompleted = !task.isCompleted;
    task.status = task.isCompleted
      ? 'completed'
      : new Date(task.deadline) < new Date()
        ? 'overdue'
        : 'todo';
    await task.save();

    return res.status(200).json({
      message: task.isCompleted
        ? 'Đã đánh dấu hoàn thành công việc'
        : 'Đã chuyển công việc về trạng thái chưa hoàn thành',
      data: task
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi cập nhật trạng thái công việc',
      error: error.message
    });
  }
});

// Chức năng 4: Xóa công việc
// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Mã công việc không hợp lệ' });
    }

    const deletedTask = await Task.findByIdAndDelete(id);
    if (!deletedTask) {
      return res.status(404).json({ message: 'Không tìm thấy công việc để xóa' });
    }

    return res.status(200).json({
      message: 'Xóa công việc thành công',
      data: deletedTask
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Lỗi khi xóa công việc',
      error: error.message
    });
  }
});

module.exports = router;
