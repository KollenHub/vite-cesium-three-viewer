import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import cesium from 'vite-plugin-cesium';
// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    cesium(),
  ],
  base: './',
  
  server: {
    port: 5173, // 设置服务启动端口号
    open: true, // 设置服务启动时是否自动打开浏览器
    cors: true, // 允许跨域

    // 设置代理，根据我们项目实际情况配置
    proxy: {
      "/top": {
        target: 'http://localhost:5173/material/housetop',
        changeOrigin: true,

        rewrite: (path) => path.replace(/^\/top/, ""),
      },
       "/wall": {
        target: 'http://localhost:5173/material/wall',
        changeOrigin: true,

        rewrite: (path) => path.replace(/^\/wall/, ""),
      },
    },
  },
})
