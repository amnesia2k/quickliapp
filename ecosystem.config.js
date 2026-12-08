module.exports = {
  apps: [
    // ----------------------------------------
    // 1. Production Configuration
    // ----------------------------------------
    {
      name: "api.quickliapp.com",
      script: "dist/index.js",
      //   script: "npm",
      //   args: "start",
      exec_mode: "cluster",
      instances: 4, //  "max",
      env: {
        NODE_ENV: "production",
        watch: false,
      },
    },

    // ----------------------------------------
    // 2. UAT (Staging) Configuration
    // ----------------------------------------
    {
      name: "staging.api.quickliapp.com",
      script: "dist/index.js",
      //   args: "start",
      exec_mode: "cluster",
      instances: 1,
      env: {
        NODE_ENV: "uat",
        watch: false,
      },
    },

    // ----------------------------------------
    // 3. Development Configuration
    // ----------------------------------------
    {
      name: "dev.api.quickliapp.com",
      script: "dist/index.js",
      // args: "start",
      exec_mode: "cluster",
      instances: 2,
      env: {
        NODE_ENV: "development",
        watch: false,
        // ignore_watch: ["node_modules", "logs"],
      },
    },
    // ----------------------------------------
    // 4. Test Configuration (runs 'npm run dev')
    // ----------------------------------------
    {
      name: "test.api.quickliapp.com",
      script: "npm",
      args: "run dev",
      exec_mode: "fork",
      instances: 1,
      env: {
        NODE_ENV: "development",
        watch: true,
        ignore_watch: ["node_modules", "logs"],
      },
    },
  ],
};
