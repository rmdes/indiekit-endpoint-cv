import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

import CvEndpoint from "../index.js";
import { apiController } from "../lib/controllers/api.js";
import { dashboardController } from "../lib/controllers/dashboard.js";
import { call, createApplication } from "./support/database.js";

const directories = [];
const contentDirectory = () => {
  const directory = mkdtempSync(join(tmpdir(), "cv-test-"));
  directories.push(directory);
  return directory;
};
afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

const getData = async (application) =>
  (await call(apiController.getData, application)).body;

test("saves through Indiekit's collections, without a content directory", async () => {
  const application = createApplication();
  const response = await call(dashboardController.addExperience, application, {
    body: { title: "Engineer", highlights: "One\r\nTwo" },
  });

  assert.equal(response.location, "/cv?saved=1#experience");
  assert.equal(existsSync("/nowhere"), false);
  const data = await getData(application);
  assert.equal(data.experience[0].title, "Engineer");
  assert.deepEqual(data.experience[0].highlights, ["One", "Two"]);
  assert.equal(data._id, undefined);
});

test("writes the data file when there is a content directory", async () => {
  const contentDir = contentDirectory();
  const application = createApplication([], { contentDir });
  await call(dashboardController.addLanguage, application, {
    body: { name: "Dutch" },
  });

  const file = JSON.parse(readFileSync(join(contentDir, "_data", "cv.json")));
  assert.deepEqual(file, await getData(application));
});

test("edits and deletes a category with a percent sign in its name", async () => {
  const application = createApplication();
  const params = { category: "100% remote" };
  for (const [add, edit, remove, key] of [
    ["addSkillCategory", "editSkillCategoryHandler", "deleteSkillCategory", "skills"],
    ["addInterestCategory", "editInterestCategoryHandler", "deleteInterestCategory", "interests"],
  ]) {
    await call(dashboardController[add], application, {
      body: { category: params.category, items: "Git" },
    });
    await call(dashboardController[edit], application, {
      params,
      body: { items: "Git, Docker" },
    });
    assert.deepEqual((await getData(application))[key], {
      "100% remote": ["Git", "Docker"],
    });
    await call(dashboardController[remove], application, { params });
    assert.deepEqual((await getData(application))[key], {});
  }
});

test("moves a category with a percent sign in its name", async () => {
  const application = createApplication();
  for (const category of ["Tools", "100%"]) {
    const body = { category, items: "Git" };
    await call(dashboardController.addSkillCategory, application, { body });
    await call(dashboardController.addInterestCategory, application, { body });
  }
  const request = { params: { category: "100%" }, path: "/skills/100%25/up" };
  await call(dashboardController.moveSkillCategory, application, request);
  await call(dashboardController.moveInterestCategory, application, request);

  const data = await getData(application);
  assert.deepEqual(Object.keys(data.skills), ["100%", "Tools"]);
  assert.deepEqual(Object.keys(data.interests), ["100%", "Tools"]);
});

test("publishes interests saved by an old version as categories", async () => {
  const application = createApplication([
    { _id: "cv", interests: ["Docker", "Books"], interestTypes: { Docker: "work" } },
  ]);
  const data = await getData(application);
  assert.deepEqual(data.interests, { Work: ["Docker"], Personal: ["Books"] });
  assert.deepEqual(data.interestTypes, { Work: "work", Personal: "personal" });
});

test("publishes an empty CV before anything is saved", async () => {
  const response = await call(apiController.getData, createApplication());
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.experience, []);
});

test("answers 503 without a database, not an empty CV", async () => {
  const response = await call(apiController.getData, createApplication(null));
  assert.equal(response.statusCode, 503);
  assert.equal(response.body.experience, undefined);
});

test("writes the data file at start, once the database is there", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const contentDir = contentDirectory();
  const file = join(contentDir, "_data", "cv.json");
  const ready = createApplication([{ _id: "cv", languages: [{ name: "Dutch" }] }]);
  const application = { contentDir, collections: { get: () => undefined } };
  const endpoint = new CvEndpoint();
  endpoint.init({
    addCollection() {},
    addEndpoint() {},
    config: { application },
  });

  t.mock.timers.tick(5000);
  await wait(20);
  assert.equal(existsSync(file), false);

  application.collections = ready.collections;
  t.mock.timers.tick(5000);
  await wait(20);
  assert.equal(JSON.parse(readFileSync(file)).languages[0].name, "Dutch");

  // It has done its work: a file removed later is not written again
  rmSync(file);
  t.mock.timers.tick(20_000);
  await wait(20);
  assert.equal(existsSync(file), false);
  endpoint.destroy();
});
