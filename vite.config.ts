import { configDefaults } from 'vitest/config';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localApi } from './dev/localApi';
import { mobileHttps } from './dev/mobileHttps';
import { staticCompression } from './dev/staticCompression';

export default defineConfig(({ command }) => ({ test: { maxWorkers: 2, exclude: [...configDefaults.exclude, '**/.verification-cache/**'] }, plugins: [react(), localApi(), staticCompression()], server: { fs: { deny: ['.env','.env.*','*.{crt,pem}','**/.git/**','**/.local/**','**/*.sqlite*','**/admin-token.txt'] }, proxy: process.env.OPERATOR_CATALOG_LOCAL_FEED==='on'?{'/api/catalog-spots':{target:'http://127.0.0.1:5200',changeOrigin:true}}:undefined, port: 5173, strictPort: true, ...mobileHttps(command) } }));

