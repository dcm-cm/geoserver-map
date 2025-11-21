import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const MapInitializer = () => {
  const map = useMap();

  useEffect(() => {
    if (map) {
      setTimeout(() => {
        map.invalidateSize();
        console.log("Mapa GeoWebCache redimensionado");
      }, 100);
    }
  }, [map]);

  return null;
};

// Componente de controle de modo de cache
const CacheModeControl = ({ currentMode, onModeChange, cacheStats }) => {
  const map = useMap();
  
  useEffect(() => {
    if (!map) return;

    const ModeControl = L.Control.extend({
      onAdd: function(map) {
        const div = L.DomUtil.create('div', 'leaflet-control-custom');
        div.id = 'cache-mode-control';
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '12px';
        div.style.minWidth = '250px';

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        return div;
      }
    });

    const modeControl = new ModeControl({ position: 'topright' });
    modeControl.addTo(map);

    return () => {
      map.removeControl(modeControl);
    };
  }, [map]);

  useEffect(() => {
    const container = document.getElementById('cache-mode-control');
    if (!container) return;

    container.innerHTML = `
      <div style="margin-bottom: 8px;">
        <strong>Modo de Cache:</strong>
      </div>
      <select id="cache-mode-select" style="width: 100%; padding: 4px; margin-bottom: 10px;">
        <option value="wmts">WMTS (Cache Total)</option>
        <option value="tms">TMS (Tile Map Service)</option>
        <option value="wms-cached">WMS com Cache (tiled=true)</option>
        <option value="wms-direct">WMS Direto (sem cache)</option>
      </select>
      <div style="font-size: 11px; color: #666; margin-top: 10px; padding-top: 10px; border-top: 1px solid #ddd;">
        <div style="margin-bottom: 5px;">
          <strong>Estatísticas:</strong>
        </div>
        <div style="margin-bottom: 3px;">
          Tiles Carregados: <strong>${cacheStats.loaded}</strong>
        </div>
        <div style="margin-bottom: 3px;">
          Cache Hits: <strong style="color: #4caf50;">${cacheStats.hits}</strong>
        </div>
        <div style="margin-bottom: 3px;">
          Cache Miss: <strong style="color: #f44336;">${cacheStats.misses}</strong>
        </div>
        <div style="margin-top: 8px;">
          Hit Rate: <strong style="color: ${cacheStats.hits > cacheStats.misses ? '#4caf50' : '#ff9800'};">
            ${cacheStats.loaded > 0 ? Math.round((cacheStats.hits / cacheStats.loaded) * 100) : 0}%
          </strong>
        </div>
      </div>
      <button id="clear-stats-btn" style="width: 100%; padding: 6px; margin-top: 10px; background: #f44336; color: white; border: none; border-radius: 3px; cursor: pointer;">
        Limpar Estatísticas
      </button>
    `;

    const select = container.querySelector('#cache-mode-select');
    const clearBtn = container.querySelector('#clear-stats-btn');
    
    select.value = currentMode;
    
    select.addEventListener('change', (e) => {
      onModeChange(e.target.value);
    });

    clearBtn.addEventListener('click', () => {
      onModeChange(currentMode, true);
    });
  }, [currentMode, cacheStats, onModeChange]);

  return null;
};

// Componente de informações sobre GeoWebCache
const GeoWebCacheInfoControl = ({ mode }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    const InfoControl = L.Control.extend({
      onAdd: function(map) {
        const div = L.DomUtil.create('div', 'leaflet-control-info');
        div.id = 'gwc-info-container';
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '11px';
        div.style.maxWidth = '280px';

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        return div;
      }
    });

    const infoControl = new InfoControl({ position: 'bottomright' });
    infoControl.addTo(map);

    return () => {
      map.removeControl(infoControl);
    };
  }, [map]);

  useEffect(() => {
    const container = document.getElementById('gwc-info-container');
    if (!container) return;

    const modeInfo = {
      'wmts': {
        title: 'WMTS - Web Map Tile Service',
        desc: 'Padrão OGC para tiles cacheados. Máxima performance.',
        cache: '✅ Cache completo',
        filters: '❌ Não suporta filtros CQL',
        speed: '🚀 Muito rápido (5-20ms)',
        use: 'Ideal para visualização de dados estáticos'
      },
      'tms': {
        title: 'TMS - Tile Map Service',
        desc: 'Serviço de tiles simples e eficiente.',
        cache: '✅ Cache completo',
        filters: '❌ Não suporta filtros CQL',
        speed: '🚀 Muito rápido (5-20ms)',
        use: 'Compatível com muitos clientes'
      },
      'wms-cached': {
        title: 'WMS com Cache (tiled=true)',
        desc: 'WMS híbrido que usa cache quando possível.',
        cache: '⚠️ Cache parcial',
        filters: '✅ Suporta filtros (desativa cache)',
        speed: '⚡ Rápido (20-100ms)',
        use: 'Balanceamento entre cache e flexibilidade'
      },
      'wms-direct': {
        title: 'WMS Direto (sem cache)',
        desc: 'WMS tradicional sem cache. Sempre renderiza.',
        cache: '❌ Sem cache',
        filters: '✅ Suporta todos os filtros',
        speed: '🐌 Lento (200-500ms)',
        use: 'Dados dinâmicos ou tempo real'
      }
    };

    const info = modeInfo[mode] || modeInfo['wmts'];

    container.innerHTML = `
      <div style="margin-bottom: 8px; border-bottom: 2px solid #1976d2; padding-bottom: 5px;">
        <strong style="color: #1976d2;">${info.title}</strong>
      </div>
      <div style="margin-top: 8px;">
        <p style="margin: 0 0 10px 0; line-height: 1.4;">
          ${info.desc}
        </p>
        <div style="margin-bottom: 5px;">
          <strong>Cache:</strong> ${info.cache}
        </div>
        <div style="margin-bottom: 5px;">
          <strong>Filtros:</strong> ${info.filters}
        </div>
        <div style="margin-bottom: 5px;">
          <strong>Velocidade:</strong> ${info.speed}
        </div>
        <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #ddd; font-size: 10px; color: #666;">
          <strong>Uso ideal:</strong> ${info.use}
        </div>
      </div>
    `;
  }, [mode]);

  return null;
};

// Componente principal de layer com GeoWebCache
const GeoWebCacheLayer = ({ mode, onStatsUpdate }) => {
  const map = useMap();
  const [currentLayer, setCurrentLayer] = useState(null);

  useEffect(() => {
    if (!map) return;

    // Remover camada anterior
    if (currentLayer) {
      map.removeLayer(currentLayer);
    }

    let layer;
    const layerName = 'geo_data_base:alerts';

    console.log(`GWC: Criando camada no modo ${mode}`);

    switch (mode) {
      case 'wmts':
        // WMTS - Padrão OGC
        const wmtsUrl = `/geoserver/gwc/service/wmts?` +
          `layer=${layerName}&` +
          `style=&` +
          `tilematrixset=EPSG:4326&` +
          `Service=WMTS&` +
          `Request=GetTile&` +
          `Version=1.0.0&` +
          `Format=image/png&` +
          `TileMatrix=EPSG:4326:{z}&` +
          `TileCol={x}&` +
          `TileRow={y}`;

        layer = L.tileLayer(wmtsUrl, {
          attribution: 'GeoServer WMTS Cache',
          maxZoom: 18,
          minZoom: 2,
          tileSize: 256
        });
        break;

      case 'tms':
        // TMS - Tile Map Service
        layer = L.tileLayer(
          `/geoserver/gwc/service/tms/1.0.0/${layerName}@EPSG:4326@png/{z}/{x}/{y}.png`,
          {
            tms: true,
            attribution: 'GeoServer TMS Cache',
            maxZoom: 18,
            minZoom: 2,
            tileSize: 256
          }
        );
        break;

      case 'wms-cached':
        // WMS com cache (tiled=true)
        layer = L.tileLayer.wms('/geoserver/gwc/service/wms', {
          layers: layerName,
          format: 'image/png',
          transparent: true,
          version: '1.1.1',
          tiled: true,
          attribution: 'GeoServer WMS (cached)',
          maxZoom: 18,
          minZoom: 2
        });
        break;

      case 'wms-direct':
        // WMS direto sem cache
        layer = L.tileLayer.wms('/geoserver/geo_data_base/wms', {
          layers: layerName,
          format: 'image/png',
          transparent: true,
          version: '1.1.1',
          attribution: 'GeoServer WMS (direct)',
          maxZoom: 18,
          minZoom: 2
        });
        break;

      default:
        console.error('Modo desconhecido:', mode);
        return;
    }

    // Adicionar listeners para estatísticas
    let loadCount = 0;
    let hitCount = 0;
    let missCount = 0;

    layer.on('loading', () => {
      console.log('GWC: Carregando tiles...');
    });

    layer.on('tileload', (e) => {
      loadCount++;
      console.log('GWC: Tile carregado:', e.coords);
      
      // Tentar detectar se veio do cache pelos headers (se possível)
      // Nota: isso requer acesso aos headers da resposta, que normalmente não está disponível no browser
      onStatsUpdate({ loaded: loadCount, hits: hitCount, misses: missCount });
    });

    layer.on('tileerror', (error) => {
      console.error('GWC: Erro ao carregar tile:', error);
      missCount++;
      onStatsUpdate({ loaded: loadCount, hits: hitCount, misses: missCount });
    });

    layer.on('load', () => {
      console.log('GWC: Todos os tiles carregados!');
    });

    layer.addTo(map);
    setCurrentLayer(layer);

    console.log(`GWC: Camada ${mode} adicionada ao mapa`);

    return () => {
      if (layer) {
        map.removeLayer(layer);
      }
    };
  }, [map, mode]);

  return null;
};

export default function GeoWebCacheView() {
  console.log("GeoWebCacheView component rendering...");
  
  const [cacheMode, setCacheMode] = useState('wmts');
  const [cacheStats, setCacheStats] = useState({ loaded: 0, hits: 0, misses: 0 });

  const handleModeChange = (newMode, clearStats = false) => {
    console.log("Mudando modo de cache para:", newMode);
    setCacheMode(newMode);
    
    if (clearStats) {
      setCacheStats({ loaded: 0, hits: 0, misses: 0 });
    }
  };

  const handleStatsUpdate = (newStats) => {
    setCacheStats(newStats);
  };
  
  return (
    <MapContainer
      center={[-15.7801, -47.9292]}
      zoom={6}
      style={{ 
        height: "100vh", 
        width: "100vw"
      }}
      scrollWheelZoom={true}
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapInitializer />
      
      {/* Controle de modo de cache */}
      <CacheModeControl 
        currentMode={cacheMode} 
        onModeChange={handleModeChange}
        cacheStats={cacheStats}
      />
      
      {/* Informações sobre o modo atual */}
      <GeoWebCacheInfoControl mode={cacheMode} />
      
      {/* Camada GeoWebCache */}
      <GeoWebCacheLayer 
        mode={cacheMode}
        onStatsUpdate={handleStatsUpdate}
      />
    </MapContainer>
  );
}
