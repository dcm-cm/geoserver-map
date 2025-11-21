import { useState } from 'react'
// import MapView from './MapView'
import WCSView from './WCSView'
import GeoWebCacheView from './GeoWebCacheView'
import TrafficJamsView from './TrafficJamsView'
import './App.css'

function App() {
  const [viewMode, setViewMode] = useState('wms') // 'wms', 'wcs', 'gwc', ou 'traffic'

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
      {/* Botões de alternância de visualização */}
      <div style={{
        position: 'absolute',
        top: '10px',
        left: '10px',
        zIndex: 1000,
        display: 'flex',
        gap: '10px',
        flexWrap: 'wrap'
      }}>
        <button
          onClick={() => setViewMode('wms')}
          style={{
            padding: '10px 20px',
            backgroundColor: viewMode === 'wms' ? '#1976d2' : 'white',
            color: viewMode === 'wms' ? 'white' : '#1976d2',
            border: '2px solid #1976d2',
            borderRadius: '5px',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '14px',
            boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
            transition: 'all 0.3s ease'
          }}
        >
          📍 Alertas
        </button>
        <button
          onClick={() => setViewMode('traffic')}
          style={{
            padding: '10px 20px',
            backgroundColor: viewMode === 'traffic' ? '#ff5722' : 'white',
            color: viewMode === 'traffic' ? 'white' : '#ff5722',
            border: '2px solid #ff5722',
            borderRadius: '5px',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '14px',
            boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
            transition: 'all 0.3s ease'
          }}
        >
          🚗 Congestionamentos
        </button>
        <button
          onClick={() => setViewMode('wcs')}
          style={{
            padding: '10px 20px',
            backgroundColor: viewMode === 'wcs' ? '#1976d2' : 'white',
            color: viewMode === 'wcs' ? 'white' : '#1976d2',
            border: '2px solid #1976d2',
            borderRadius: '5px',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '14px',
            boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
            transition: 'all 0.3s ease'
          }}
        >
          🗺️ WCS View
        </button>
        <button
          onClick={() => setViewMode('gwc')}
          style={{
            padding: '10px 20px',
            backgroundColor: viewMode === 'gwc' ? '#4caf50' : 'white',
            color: viewMode === 'gwc' ? 'white' : '#4caf50',
            border: '2px solid #4caf50',
            borderRadius: '5px',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '14px',
            boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
            transition: 'all 0.3s ease'
          }}
        >
          🚀 GeoWebCache
        </button>
      </div>

      {/* Renderizar visualização selecionada */}
      {/* {viewMode === 'wms' && <MapView />} */}
      {viewMode === 'traffic' && <TrafficJamsView />}
      {viewMode === 'wcs' && <WCSView />}
      {viewMode === 'gwc' && <GeoWebCacheView />}
    </div>
  )
}

export default App
