import {defineConfig} from 'vite';

export default defineConfig({
  server: {host: '127.0.0.1', strictPort: true},
  build: {
    rollupOptions: {
      input: {entry: 'index.html', summer: 'summer.html', midterm: 'midterm.html', story: 'story.html'},
      output: {manualChunks: {three: ['three']}},
    },
  },
});
