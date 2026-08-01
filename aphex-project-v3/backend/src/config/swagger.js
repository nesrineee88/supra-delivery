// =====================================================
// Configuration Swagger (documentation API interactive)
// =====================================================
const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Supra Delivery API",
      version: "2.0.0",
      description:
        "API du système de gestion de flotte de livraison Supra Delivery. " +
        "Gère l'authentification, les livraisons/colis, les livreurs par zone, " +
        "les sociétés partenaires, le dépôt, et la facturation avec code-barres.",
    },
    servers: [
      { url: "http://localhost:3000/api", description: "Serveur local" },
      ...(process.env.API_URL_PRODUCTION
        ? [{ url: process.env.API_URL_PRODUCTION, description: "Serveur de production" }]
        : []),
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  // Fichiers contenant les annotations Swagger (commentaires @swagger)
  apis: ["./src/routes/*.js"],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
