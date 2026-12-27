import express from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { dashboardController } from "./lib/controllers/dashboard.js";
import { apiController } from "./lib/controllers/api.js";
import { CV_BLOCKS } from "./lib/blocks.js";
import {
  getContentDirectory,
  getCvData,
  getDefaultCvData,
  writeCvFile,
} from "./lib/storage/cv.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const protectedRouter = express.Router();
const publicRouter = express.Router();

const defaults = {
  mountPath: "/cv",
};

export default class CvEndpoint {
  name = "CV editor endpoint";

  constructor(options = {}) {
    this.options = { ...defaults, ...options };
    this.mountPath = this.options.mountPath;
  }

  get localesDirectory() {
    return path.join(__dirname, "locales");
  }

  get viewsDirectory() {
    return path.join(__dirname, "views");
  }

  get navigationItems() {
    return {
      href: this.options.mountPath,
      text: "cv.title",
      requiresDatabase: true,
    };
  }

  get shortcutItems() {
    return {
      url: this.options.mountPath,
      name: "cv.title",
      iconName: "briefcase",
      requiresDatabase: true,
    };
  }

  /**
   * v2 block declarations (Phase 7). Real `get blocks()` contract — makes CV
   * sections placeable on the `standalone` surface (page:cv) as well as the
   * homepage. Ids are the same as the (now-removed) legacy `homepageSections`,
   * preserving the contract with stored compositions + theme `sections/cv-*.njk`
   * partials. This is now CV's SOLE plugin-discovery contract.
   */
  get blocks() {
    return CV_BLOCKS;
  }

  /**
   * Protected routes (require authentication)
   */
  get routes() {
    // Dashboard - main admin UI
    protectedRouter.get("/", dashboardController.get);

    // Save CV data
    protectedRouter.post("/save", dashboardController.save);

    // CRUD for individual sections
    protectedRouter.post("/experience/add", dashboardController.addExperience);
    protectedRouter.post("/experience/:index/edit", dashboardController.editExperience);
    protectedRouter.post("/experience/:index/delete", dashboardController.deleteExperience);

    protectedRouter.post("/projects/add", dashboardController.addProject);
    protectedRouter.post("/projects/:index/edit", dashboardController.editProject);
    protectedRouter.post("/projects/:index/delete", dashboardController.deleteProject);

    protectedRouter.post("/education/add", dashboardController.addEducation);
    protectedRouter.post("/education/:index/edit", dashboardController.editEducation);
    protectedRouter.post("/education/:index/delete", dashboardController.deleteEducation);

    protectedRouter.post("/languages/add", dashboardController.addLanguage);
    protectedRouter.post("/languages/:index/edit", dashboardController.editLanguage);
    protectedRouter.post("/languages/:index/delete", dashboardController.deleteLanguage);

    protectedRouter.post("/skills/add", dashboardController.addSkillCategory);
    protectedRouter.post("/skills/:category/edit", dashboardController.editSkillCategoryHandler);
    protectedRouter.post("/skills/:category/delete", dashboardController.deleteSkillCategory);
    protectedRouter.post("/skills/:category/up", dashboardController.moveSkillCategory);
    protectedRouter.post("/skills/:category/down", dashboardController.moveSkillCategory);

    protectedRouter.post("/interests/add", dashboardController.addInterestCategory);
    protectedRouter.post("/interests/:category/edit", dashboardController.editInterestCategoryHandler);
    protectedRouter.post("/interests/:category/delete", dashboardController.deleteInterestCategory);
    protectedRouter.post("/interests/:category/up", dashboardController.moveInterestCategory);
    protectedRouter.post("/interests/:category/down", dashboardController.moveInterestCategory);

    // Generic move (reorder) for any array section
    protectedRouter.post("/:section/:index/up", dashboardController.move);
    protectedRouter.post("/:section/:index/down", dashboardController.move);

    return protectedRouter;
  }

  /**
   * Public routes (no authentication required)
   */
  get routesPublic() {
    // The whole CV, for any website to read
    publicRouter.get("/data.json", apiController.getData);

    return publicRouter;
  }

  init(Indiekit) {
    Indiekit.addEndpoint(this);

    // (cvPageConfig is no longer written by this plugin — Phase 7 retired the
    // bespoke page-builder; /cv now renders via a site-config page:cv
    // composition. The legacy cvPageConfig data persists for the one-time
    // site-config migration that seeds page:cv.)
    Indiekit.addCollection("cvData");

    // Store config in application for controller access
    const { application } = Indiekit.config;
    application.cvConfig = this.options;
    application.cvEndpoint = this.mountPath;

    // Restore the data file for a site built from this server's content
    // directory. The database opens after plugins initialise, so wait for it.
    if (!getContentDirectory(application)) return;
    this._restoreFile = setInterval(async () => {
      if (!application.collections?.get("cvData")) return;
      clearInterval(this._restoreFile);
      try {
        const data = await getCvData(application);
        writeCvFile(application, data || getDefaultCvData());
      } catch (error) {
        console.error("[CV] Could not write data file:", error.message);
      }
    }, 5000);
  }

  destroy() {
    clearInterval(this._restoreFile);
  }
}
