export const swaggerJsDocConfig = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Quickli API",
      version: "1.0.1",
      description: "Quickli's Official API documentation.",
    },
    servers: [
      {
        url: "http://localhost:5000/api/v1",
        description: "Local development server",
      },
    ],
    components: {
      securitySchemes: {
        basicAuth: {
          type: "http",
          scheme: "basic",
        },
      },
    },
    security: [
      {
        basicAuth: [],
      },
    ],
  },
  // Point to all TypeScript files in the API routes for swagger-jsdoc to parse JSDoc comments
  apis: [
    "./src/api/v1/app/routes/*.ts",
    "./src/api/v1/app/routes/**/*.ts",
    "./src/api/v1/controllers/*.ts",
    "./src/api/v1/controllers/**/*.ts",
  ],
};
