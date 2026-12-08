# QuickliApp

## Getting Started

### Prerequisites

Make sure you have the following installed on your machine:

- Node.js
- yarn or npm (Node Package Manager)
- bun (install bun.js from bun.sh)
- Docker (if using the dev:docker script)

### Installation

Clone the repository:

```bash
git clone https://github.com/....git #get the url
cd api.quickliapp
```

Install dependencies:

```bash
yarn
```

### Environment Variables

Create a `.env` file in the root of your project and configure the necessary environment variables. You can use the `.env.example` file as a template.

### Scripts

- `yarn start`: Start the application in production mode.
- `yarn run dev`: Start the development server with hot-reloading using ts-node.
- `yarn run build`: Build the TypeScript files in the `src` directory to the `dist` directory.
- `yarn run build:prod`: Build the TypeScript files for production.
- `yarn run dev:docker`: Start the development environment using Docker.

## Usage

Explain how to use your project, including any specific steps or configurations required.

## Contributing

If you'd like to contribute to the project, please follow the standard GitHub flow:

1. Create a new branch for your feature or bug fix.
2. Make your changes.
3. Open a pull request.

# Quickli Storage -> S3 Bucket

# OTP SENDING -> Termii, BulkSmsNigeria, Infobip
