/** Where the tests find the two builds. TEST_PORT moves both, so that two checkouts can test side by side. */
export const publicPort = Number(process.env.TEST_PORT ?? 4330);
export const previewPort = publicPort + 1;
