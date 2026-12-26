const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Tên công việc không được để trống'],
      trim: true,
      maxlength: [200, 'Tên công việc tối đa 200 ký tự']
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2000, 'Nội dung công việc tối đa 2000 ký tự']
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    deadline: {
      type: Date,
      required: [true, 'Hạn hoàn thành không được để trống']
    },
    priority: {
      type: String,
      enum: {
        values: ['Low', 'Medium', 'High'],
        message: 'Mức độ ưu tiên phải là Low, Medium hoặc High'
      },
      default: 'Medium'
    },
    status: {
      type: String,
      enum: {
        values: ['todo', 'inprogress', 'completed', 'overdue'],
        message: 'Trạng thái phải là todo, inprogress, completed hoặc overdue'
      },
      default: 'todo'
    },
    isCompleted: {
      type: Boolean,
      default: false
    }
  },
  {
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_, ret) => {
        ret.id = ret._id;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model('Task', taskSchema);
