export const ENV = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
  USE_MOCK_API: (import.meta.env.VITE_USE_MOCK_API ?? 'true') === 'true',
  ENABLE_DEMO_MODE: (import.meta.env.VITE_ENABLE_DEMO_MODE ?? 'true') === 'true',
  APP_NAME: 'DriveSphere',
  PROJECT_ID: 'TCMAJA1289',
  CURRENCY_CODE: 'INR',
  CURRENCY_SYMBOL: '₹',
} as const;
