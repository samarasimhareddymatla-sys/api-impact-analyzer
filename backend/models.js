import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = { type: String, required: true };
const options = { timestamps: true, versionKey: false };

export const User = model(
  'User',
  new Schema(
    {
      _id: id,
      name: String,
      email: { type: String, unique: true },
      passwordHash: String,
    },
    options
  )
);
export const Project = model(
  'Project',
  new Schema(
    {
      _id: id,
      owner: id,
      name: String,
      description: String,
    },
    options
  )
);
export const Report = model(
  'Report',
  new Schema(
    {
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
    },
    options
  )
);
