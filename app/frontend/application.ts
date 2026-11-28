import { createInertiaApp } from '@inertiajs/react';
import IssuesIndex from './pages/Issues/Index';

void createInertiaApp({
  resolve(name) {
    if (name === 'Issues/Index') return IssuesIndex;
    throw new Error(`Unknown Inertia page: ${name}`);
  },
});
