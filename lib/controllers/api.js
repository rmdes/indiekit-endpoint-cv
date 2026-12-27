/**
 * Public API controller
 * Serves CV data as JSON, for any website to read
 */

import { getCvData, getDefaultCvData } from "../storage/cv.js";

export const apiController = {
  /**
   * GET /cv/data.json - Public CV data endpoint
   */
  async getData(request, response) {
    const { application } = request.app.locals;

    try {
      const data = (await getCvData(application)) || getDefaultCvData();

      // Strip MongoDB internal fields
      const { _id, ...cvData } = data;

      response.json(cvData);
    } catch (error) {
      console.error("[CV] API error:", error);
      // Not an empty CV: a website would publish it
      response.status(503).json({ error: "CV unavailable" });
    }
  },
};
