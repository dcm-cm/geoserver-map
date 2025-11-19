import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Carrega variáveis de ambiente baseadas no mode
  const env = loadEnv(mode, process.cwd(), '')
  
  const geoserverUrl = env.VITE_GEOSERVER_URL || 'http://localhost:8080'
  console.log('🌍 GeoServer URL:', geoserverUrl)
  
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/geoserver': {
          target: geoserverUrl,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/geoserver/, '/geoserver'),
          configure: (proxy, options) => {
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('📡 Proxy request to:', proxyReq.path)
            })
          }
        }
      }
    }
  }
})
