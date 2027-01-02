import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { User, Project, Report } from './models.js';

export async function connect(uri) {
  if (!uri) {
    return { demo: true, users: demoCollection(), projects: demoCollection(), reports: demoCollection() };
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  await User.init(); // Wait for the unique email index before accepting sign-ups.
  return {
    demo: false,
    users: mongoCollection(User),
    projects: mongoCollection(Project),
    reports: mongoCollection(Report),
  };
}

function mongoCollection(Model) {
  return {
    first: filter => Model.findOne(filter).lean(),
    all: filter => Model.find(filter).sort({ createdAt: -1 }).lean(),
    async add(data) {
      const document = await Model.create({ ...data, _id: randomUUID() });
      return document.toObject();
    },
    update(filter, changes) {
      const options = { returnDocument: 'after', runValidators: true };
      return Model.findOneAndUpdate(filter, { $set: changes }, options).lean();
    },
    remove: filter => Model.deleteMany(filter),
  };
}

// The demo uses arrays, with the same five operations as MongoDB.
function demoCollection() {
  let rows = [];
  function matches(row, filter) {
    return Object.keys(filter).every(key => row[key] === filter[key]);
  }
  function first(filter) {
    return rows.find(row => matches(row, filter));
  }

  return {
    first,
    all: filter => rows.filter(row => matches(row, filter)),
    add(data) {
      if (data.email && first({ email: data.email })) {
        throw Object.assign(new Error('Duplicate email'), { code: 11000 });
      }
      const row = { ...data, _id: randomUUID(), createdAt: new Date() };
      rows.unshift(row);
      return row;
    },
    update(filter, changes) {
      const row = first(filter);
      if (row) Object.assign(row, changes);
      return row;
    },
    remove(filter) {
      rows = rows.filter(row => !matches(row, filter));
    },
  };
}
