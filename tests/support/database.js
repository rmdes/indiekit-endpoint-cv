/**
 * Indiekit's Collection API, in memory: the part this plug-in uses. Like
 * SQLite, it refuses values that are not JSON.
 * @see {@link https://getindiekit.com/api/add-collection}
 */
import assert from "node:assert/strict";

const clone = (doc) => {
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc, "Not plain JSON");
  return structuredClone(doc);
};

export const createCollection = (docs = []) => {
  const index = (query) =>
    docs.findIndex((doc) =>
      Object.entries(query).every(([key, value]) => doc[key] === value),
    );
  return {
    docs,
    findOne: async (query) => structuredClone(docs[index(query)]) ?? null,
    async replaceOne(query, replacement, { upsert } = {}) {
      const at = index(query);
      if (at >= 0) docs[at] = clone(replacement);
      else if (upsert) docs.push(clone(replacement));
    },
  };
};

/**
 * @param {Array<object>} [docs] - CV documents; `null` for no database
 * @param {object} [options] - Other application values
 * @returns {object} Application
 */
export const createApplication = (docs = [], options = {}) => {
  const collection = docs && createCollection(docs);
  return {
    cvEndpoint: "/cv",
    contentDir: "/nowhere/content",
    collections: {
      get: (name) => (name === "cvData" && collection) || undefined,
    },
    ...options,
  };
};

/**
 * Call a controller as Express would
 * @param {Function} handler - Controller
 * @param {object} application - Application
 * @param {object} [request] - Request values
 * @returns {Promise<object>} Response
 */
export const call = async (handler, application, request = {}) => {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
    render(view, locals) {
      this.view = view;
      this.body = locals;
    },
    redirect(location) {
      this.location = location;
    },
  };
  await handler(
    { app: { locals: { application } }, params: {}, body: {}, ...request },
    response,
  );
  return response;
};
