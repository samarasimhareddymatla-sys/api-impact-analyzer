import { Schema, model } from 'mongoose';

const id = { type: String, required: true };
const options = { timestamps: true, versionKey: false };

const userSchema = new Schema({
  _id: id,
  name: String,
  email: { type: String, unique: true },
  passwordHash: String,
}, options);

const projectSchema = new Schema({
  _id: id,
  owner: id,
  name: String,
  description: String,
}, options);

const reportSchema = new Schema({
  _id: id,
  owner: id,
  projectId: id,
  apiName: String,
  endpoint: String,
  method: String,
  previousVersion: String,
  updatedVersion: String,
  variable: String,
  optional: [String],
  previousSchema: [Object],
  updatedSchema: [Object],
  changes: [Object],
  impacts: [Object],
  status: String,
  aiExplanation: String,
}, options);

export const User = model('User', userSchema);
export const Project = model('Project', projectSchema);
export const Report = model('Report', reportSchema);
