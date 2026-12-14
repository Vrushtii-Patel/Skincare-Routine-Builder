import '@testing-library/jest-dom';

// jsdom has no WebGL. Returning null lets the 3D hero take its normal no-WebGL fallback
// without jsdom printing "not implemented" errors into the test output.
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];