import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { User, Project, Report } from './models.js';

// The small demo adapter supports only the exact-match filters used in this app.
function memoryTable() {
  let rows = [];
  const match = (row, filter) => Object.entries(filter).every(([k, v]) => row[k] === v);
  return {
    first: (filter) => rows.find((row) => match(row, filter)),
    all: (filter) => rows.filter((row) => match(row, filter)),
    add: (data) => {
      if (data.email && rows.some((r) => r.email === data.email))
        throw Object.assign(new Error(), { code: 11000 });
      const row = { ...data, _id: randomUUID(), createdAt: new Date() };
      rows.unshift(row);
      return row;
    },
    update: (filter, patch) => {
      const row = rows.find((r) => match(r, filter));
      if (row) Object.assign(row, patch);
      return row;
    },
    remove: (filter) => {
      rows = rows.filter((r) => !match(r, filter));
    },
  };
}

function mongoTable(Model) {
  return {
    first: (filter) => Model.findOne(filter).lean(),
    all: (filter) => Model.find(filter).sort({ createdAt: -1 }).lean(),
    add: async (data) => (await Model.create({ ...data, _id: randomUUID() })).toObject(),
    update: (filter, patch) =>
      Model.findOneAndUpdate(
        filter,
        { $set: patch },
        { returnDocument: 'after', runValidators: true }
      ).lean(),
    remove: (filter) => Model.deleteMany(filter),
  };
}

export async function connect(uri) {
  if (uri) {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    await User.init();
  }
  const table = uri ? mongoTable : memoryTable;
  return { users: table(User), projects: table(Project), reports: table(Report), demo: !uri };
}
