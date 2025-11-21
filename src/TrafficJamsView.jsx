import React, { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, useMap, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const MapInitializer = () => {
  const map = useMap();

  useEffect(() => {
    if (map) {
      setTimeout(() => {
        map.invalidateSize();
        console.log("Mapa de Congestionamentos redimensionado");
      }, 100);
    }
  }, [map]);

  return null;
};

// Componente de controle de filtros para congestionamentos
const TrafficFilterControl = ({ currentFilter, onFilterChange }) => {
  const map = useMap();
  
  useEffect(() => {
    if (!map) return;

    const FilterControl = L.Control.extend({
      onAdd: function(map) {
        const div = L.DomUtil.create('div', 'leaflet-control-custom');
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '12px';
        div.style.minWidth = '200px';

        div.innerHTML = `
          <div style="margin-bottom: 8px;">
            <strong>Filtros de Congestionamento:</strong>
          </div>
          <select id="time-filter-select" style="width: 100%; padding: 4px; margin-bottom: 5px;">
            <option value="thismonth">Mês Atual</option>
            <option value="3months">Últimos 3 Meses</option>
            <option value="6months" selected>Últimos 6 Meses</option>
            <option value="thisyear">Este Ano</option>
            <option value="all">Todos os Períodos</option>
          </select>
          <div style="margin-top: 10px; margin-bottom: 8px;">
            <strong>Nível de Congestionamento:</strong>
          </div>
          <select id="level-filter" style="width: 100%; padding: 4px; margin-bottom: 5px;">
            <option value="all">Todos os Níveis</option>
            <option value="0">Livre (0)</option>
            <option value="1">Leve (1)</option>
            <option value="2">Moderado (2)</option>
            <option value="3">Pesado (3)</option>
            <option value="4">Parado (4)</option>
            <option value="5">Bloqueado (5)</option>
          </select>
          <div style="margin-top: 10px; margin-bottom: 8px;">
            <strong>Comprimento Mínimo:</strong>
          </div>
          <select id="length-filter" style="width: 100%; padding: 4px;">
            <option value="all">Qualquer Tamanho</option>
            <option value="100">Acima de 100m</option>
            <option value="500">Acima de 500m</option>
            <option value="1000">Acima de 1km</option>
            <option value="2000">Acima de 2km</option>
          </select>
        `;

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        const timeSelect = div.querySelector('#time-filter-select');
        const levelSelect = div.querySelector('#level-filter');
        const lengthSelect = div.querySelector('#length-filter');
        
        timeSelect.value = currentFilter.time;
        levelSelect.value = currentFilter.level;
        lengthSelect.value = currentFilter.length;
        
        const updateFilters = () => {
          onFilterChange({
            time: timeSelect.value,
            level: levelSelect.value,
            length: lengthSelect.value
          });
        };

        timeSelect.addEventListener('change', updateFilters);
        levelSelect.addEventListener('change', updateFilters);
        lengthSelect.addEventListener('change', updateFilters);

        return div;
      }
    });

    const filterControl = new FilterControl({ position: 'topright' });
    filterControl.addTo(map);

    return () => {
      map.removeControl(filterControl);
    };
  }, [map, currentFilter, onFilterChange]);

  return null;
};

// Componente de legenda para congestionamentos
const TrafficLegendControl = ({ filters }) => {
  const map = useMap();
  const [legendData, setLegendData] = useState(null);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);

  // Buscar contagem de features por nível de congestionamento
  useEffect(() => {
    const fetchCounts = async () => {
      setLoading(true);
      try {
        const now = new Date();
        let cqlFilter = null;
        
        // Criar filtro temporal baseado em ts (timestamp ISO)
        switch (filters.time) {
          case 'thismonth':
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
            cqlFilter = `ts >= '${startOfMonth.toISOString()}' AND ts < '${endOfMonth.toISOString()}'`;
            break;
          case '3months':
            const last3Months = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            cqlFilter = `ts >= '${last3Months.toISOString()}'`;
            break;
          case '6months':
            const last6Months = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
            cqlFilter = `ts >= '${last6Months.toISOString()}'`;
            break;
          case 'thisyear':
            const startOfYear = new Date(now.getFullYear(), 0, 1);
            const endOfYear = new Date(now.getFullYear() + 1, 0, 1);
            cqlFilter = `ts >= '${startOfYear.toISOString()}' AND ts < '${endOfYear.toISOString()}'`;
            break;
        }

        // Adicionar filtro de nível
        if (filters.level && filters.level !== 'all') {
          const levelFilter = `level = ${filters.level}`;
          if (cqlFilter) {
            cqlFilter += ` AND ${levelFilter}`;
          } else {
            cqlFilter = levelFilter;
          }
        }

        // Adicionar filtro de comprimento
        if (filters.length && filters.length !== 'all') {
          const lengthFilter = `length >= ${filters.length}`;
          if (cqlFilter) {
            cqlFilter += ` AND ${lengthFilter}`;
          } else {
            cqlFilter = lengthFilter;
          }
        }

        // Buscar features com WFS para contar
        let wfsUrl = '/geoserver/waze/wfs?service=WFS&version=1.1.0&request=GetFeature&layer=waze:geo_data_waze_jams-gdi-redemob-go&outputFormat=application/json&propertyName=level,length,delay';

        if (cqlFilter) {
          wfsUrl += `&CQL_FILTER=${encodeURIComponent(cqlFilter)}`;
        }

        console.log('WFS URL para contagem:', wfsUrl);

        const response = await fetch(wfsUrl);
        if (response.ok) {
          const data = await response.json();
          
          // Contar por nível
          const countMap = {};
          const totalLength = {};
          const totalDelay = {};
          
          data.features.forEach(feature => {
            const level = feature.properties.level || 0;
            const length = feature.properties.length || 0;
            const delay = feature.properties.delay || 0;
            
            countMap[level] = (countMap[level] || 0) + 1;
            totalLength[level] = (totalLength[level] || 0) + length;
            totalDelay[level] = (totalDelay[level] || 0) + delay;
          });
          
          setCounts({ count: countMap, length: totalLength, delay: totalDelay });
          console.log('Contagem por nível:', { count: countMap, length: totalLength, delay: totalDelay });
        }
      } catch (error) {
        console.error('Erro ao buscar contagens:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCounts();
  }, [filters]);

  useEffect(() => {
    if (!map) return;

    const LegendControl = L.Control.extend({
      onAdd: function(map) {
        const div = L.DomUtil.create('div', 'leaflet-control-legend');
        div.id = 'traffic-legend-container';
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '11px';
        div.style.maxWidth = '280px';
        div.style.maxHeight = '400px';
        div.style.overflowY = 'auto';

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        return div;
      }
    });

    const legendControl = new LegendControl({ position: 'bottomright' });
    legendControl.addTo(map);

    return () => {
      map.removeControl(legendControl);
    };
  }, [map]);

  // Atualizar conteúdo da legenda
  useEffect(() => {
    const container = document.getElementById('traffic-legend-container');
    if (!container) return;

    if (loading) {
      container.innerHTML = `
        <div style="margin-bottom: 8px;">
          <strong>Legenda de Congestionamentos:</strong>
        </div>
        <div style="color: #999; font-style: italic;">
          Carregando...
        </div>
      `;
      return;
    }

    // Mapeamento de cores por nível de congestionamento
    const levelInfo = {
      0: { color: '#4CAF50', label: 'Livre', description: 'Trânsito fluindo normalmente' },
      1: { color: '#8BC34A', label: 'Leve', description: 'Congestionamento leve' },
      2: { color: '#FFC107', label: 'Moderado', description: 'Congestionamento moderado' },
      3: { color: '#FF9800', label: 'Pesado', description: 'Congestionamento pesado' },
      4: { color: '#F44336', label: 'Parado', description: 'Trânsito parado' },
      5: { color: '#9C27B0', label: 'Bloqueado', description: 'Via bloqueada' }
    };

    const totalJams = Object.values(counts.count || {}).reduce((a, b) => a + b, 0);
    const totalKm = Object.values(counts.length || {}).reduce((a, b) => a + b, 0) / 1000;

    let html = `
      <div style="margin-bottom: 8px; border-bottom: 2px solid #1976d2; padding-bottom: 5px;">
        <strong style="color: #1976d2;">Congestionamentos Waze</strong>
        <div style="font-size: 10px; color: #666; margin-top: 3px;">
          Total: ${totalJams} congestionamentos<br/>
          Extensão: ${totalKm.toFixed(1)} km
        </div>
      </div>
      <div style="margin-top: 8px;">
    `;

    if (totalJams === 0) {
      html += '<div style="color: #999; font-style: italic;">Nenhum congestionamento encontrado</div>';
    } else {
      // Mostrar níveis ordenados
      [0, 1, 2, 3, 4, 5].forEach(level => {
        const count = counts.count[level] || 0;
        const length = counts.length[level] || 0;
        const delay = counts.delay[level] || 0;
        const info = levelInfo[level];
        
        html += `
          <div style="display: flex; align-items: center; margin-bottom: 8px; padding: 4px; background: ${count > 0 ? '#f9f9f9' : 'transparent'}; border-radius: 3px;">
            <div style="
              width: 20px; 
              height: 4px; 
              background-color: ${info.color}; 
              border: 1px solid #232323;
              border-radius: 2px;
              margin-right: 8px;
              flex-shrink: 0;
            "></div>
            <div style="flex: 1;">
              <div style="font-weight: bold; font-size: 11px; color: #333;">
                ${info.label} (${level})
              </div>
              <div style="font-size: 9px; color: #666; margin-top: 1px;">
                ${count} jams | ${(length/1000).toFixed(1)} km
                ${delay > 0 ? ` | ${Math.round(delay/60)}min` : ''}
              </div>
            </div>
            <div style="
              font-weight: bold; 
              color: ${count > 0 ? info.color : '#999'}; 
              font-size: 12px;
              margin-left: 4px;
            ">
              ${count}
            </div>
          </div>
        `;
      });
    }

    html += '</div>';
    container.innerHTML = html;
  }, [counts, loading]);

  return null;
};

// Componente WMS para exibir linhas de congestionamento
const TrafficJamsLayer = ({ filters }) => {
  const map = useMap();
  const wmsLayerRef = useRef(null);
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [popupPosition, setPopupPosition] = useState(null);

  // Criar filtro CQL baseado nos filtros
  const createCQLFilter = () => {
    const now = new Date();
    let cqlFilter = null;
    
    // Filtro temporal baseado em ts (timestamp ISO)
    switch (filters.time) {
      case 'thismonth':
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        cqlFilter = `ts >= '${startOfMonth.toISOString()}' AND ts < '${endOfMonth.toISOString()}'`;
        break;
      case '3months':
        const last3Months = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        cqlFilter = `ts >= '${last3Months.toISOString()}'`;
        break;
      case '6months':
        const last6Months = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
        cqlFilter = `ts >= '${last6Months.toISOString()}'`;
        break;
      case 'thisyear':
        const startOfYear = new Date(now.getFullYear(), 0, 1);
        const endOfYear = new Date(now.getFullYear() + 1, 0, 1);
        cqlFilter = `ts >= '${startOfYear.toISOString()}' AND ts < '${endOfYear.toISOString()}'`;
        break;
      case 'all':
        cqlFilter = null;
        break;
    }

    // Adicionar filtro de nível
    if (filters.level && filters.level !== 'all') {
      const levelFilter = `level = ${filters.level}`;
      if (cqlFilter) {
        cqlFilter += ` AND ${levelFilter}`;
      } else {
        cqlFilter = levelFilter;
      }
    }

    // Adicionar filtro de comprimento
    if (filters.length && filters.length !== 'all') {
      const lengthFilter = `length >= ${filters.length}`;
      if (cqlFilter) {
        cqlFilter += ` AND ${lengthFilter}`;
      } else {
        cqlFilter = lengthFilter;
      }
    }
    
    return cqlFilter;
  };

  useEffect(() => {
    if (!map) return;

    // Remover camada anterior se existir
    if (wmsLayerRef.current) {
      map.removeLayer(wmsLayerRef.current);
    }

    const cqlFilter = createCQLFilter();

    // Criar camada WMS para linhas de congestionamento
    const wmsOptions = {
      layers: 'waze:geo_data_waze_jams-gdi-redemob-go',
      format: 'image/png',
      transparent: true,
      version: '1.1.1',
      attribution: 'Waze Traffic Data',
      maxZoom: 18,
      minZoom: 2,
      tileSize: 256,
      updateWhenIdle: true,
      updateWhenZooming: false,
      keepBuffer: 2
    };

    // Adicionar filtro CQL se existir
    if (cqlFilter) {
      wmsOptions.cql_filter = cqlFilter;
      console.log("WMS Congestionamentos com filtro CQL:", cqlFilter);
    }

    wmsLayerRef.current = L.tileLayer.wms('/geoserver/waze/wms', wmsOptions);
    
    // Adicionar eventos de debug
    wmsLayerRef.current.on('loading', function() {
      console.log('Traffic WMS: Iniciando carregamento dos tiles...');
    });
    
    wmsLayerRef.current.on('load', function() {
      console.log('Traffic WMS: Tiles carregados com sucesso!');
    });
    
    wmsLayerRef.current.on('tileerror', function(error) {
      console.error('Traffic WMS: Erro ao carregar tile:', error);
      console.error('Traffic WMS: URL do tile que falhou:', error.tile.src);
    });
    
    wmsLayerRef.current.addTo(map);
    
    console.log("Camada WMS de Congestionamentos criada e adicionada ao mapa");
    console.log("URL base:", '/geoserver/waze/wms');
    console.log("Opções WMS:", wmsOptions);

    // Handler de clique no mapa
    const handleMapClick = async (e) => {
      const layerName = 'waze:geo_data_waze_jams-gdi-redemob-go';
      const point = map.latLngToContainerPoint(e.latlng);
      const size = map.getSize();
      const bounds = map.getBounds();
      const bbox = bounds.toBBoxString();

      // Construir URL GetFeatureInfo
      let url = `/geoserver/waze/wms?` +
        `SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&` +
        `LAYERS=${layerName}&QUERY_LAYERS=${layerName}&` +
        `INFO_FORMAT=application/json&FEATURE_COUNT=50&` +
        `X=${Math.floor(point.x)}&Y=${Math.floor(point.y)}&` +
        `SRS=EPSG:4326&WIDTH=${size.x}&HEIGHT=${size.y}&` +
        `BBOX=${bbox}`;

      // Adicionar filtro CQL se existir
      if (cqlFilter) {
        url += `&CQL_FILTER=${encodeURIComponent(cqlFilter)}`;
      }

      console.log("GetFeatureInfo URL:", url);

      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("GetFeatureInfo response:", data);

        if (data.features && data.features.length > 0) {
          setSelectedFeature(data.features[0]);
          setPopupPosition(e.latlng);
        } else {
          console.log("Nenhum congestionamento encontrado nesta posição");
        }
      } catch (error) {
        console.error("Erro ao buscar informações do congestionamento:", error);
      }
    };

    map.on('click', handleMapClick);

    return () => {
      if (wmsLayerRef.current) {
        map.removeLayer(wmsLayerRef.current);
      }
      map.off('click', handleMapClick);
    };
  }, [map, filters]);

  return (
    <>
      {popupPosition && selectedFeature && (
        <Popup
          position={popupPosition}
          closeOnClick={false}
          maxWidth={500}
          onClose={() => {
            setSelectedFeature(null);
            setPopupPosition(null);
          }}
        >
          <div style={{ 
            width: '400px', 
            maxHeight: '400px', 
            overflow: 'hidden',
            fontFamily: 'Arial, sans-serif'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem',
              borderBottom: '1px solid #ddd',
              backgroundColor: '#f5f5f5'
            }}>
              <div style={{
                width: '20px',
                height: '4px',
                backgroundColor: selectedFeature.properties.level === 0 ? '#4CAF50' : 
                                selectedFeature.properties.level === 1 ? '#8BC34A' :
                                selectedFeature.properties.level === 2 ? '#FFC107' :
                                selectedFeature.properties.level === 3 ? '#FF9800' :
                                selectedFeature.properties.level === 4 ? '#F44336' : '#9C27B0',
                borderRadius: '2px'
              }}></div>
              <div>
                <strong style={{ color: '#1976d2' }}>
                  Congestionamento Nível {selectedFeature.properties.level}
                </strong>
              </div>
            </div>
            
            <div style={{
              padding: '1rem',
              maxHeight: '300px',
              overflowY: 'auto'
            }}>
              {Object.entries(selectedFeature.properties || {}).map(([key, value]) => {
                if (value !== null && value !== undefined && value !== '') {
                  let displayValue = value;
                  let displayKey = key;

                  // Formatação especial para campos específicos
                  if (key === 'length') {
                    displayValue = `${(value / 1000).toFixed(2)} km`;
                    displayKey = 'Comprimento';
                  } else if (key === 'delay') {
                    displayValue = `${Math.round(value / 60)} minutos`;
                    displayKey = 'Atraso';
                  } else if (key === 'speed') {
                    displayValue = `${value} km/h`;
                    displayKey = 'Velocidade';
                  } else if (key === 'level') {
                    const levels = {0: 'Livre', 1: 'Leve', 2: 'Moderado', 3: 'Pesado', 4: 'Parado', 5: 'Bloqueado'};
                    displayValue = `${value} - ${levels[value] || 'Desconhecido'}`;
                    displayKey = 'Nível';
                  } else if (key === 'ts') {
                    displayValue = new Date(value).toLocaleString('pt-BR');
                    displayKey = 'Data/Hora';
                  } else {
                    displayKey = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                  }

                  return (
                    <div
                      key={key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '0.5rem',
                        padding: '0.25rem 0'
                      }}
                    >
                      <span style={{
                        fontWeight: 'bold',
                        color: '#1976d2'
                      }}>
                        {displayKey}:
                      </span>
                      <span style={{
                        fontWeight: 'bold',
                        color: '#666',
                        textAlign: 'right',
                        maxWidth: '200px',
                        wordBreak: 'break-word'
                      }}>
                        {displayValue}
                      </span>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        </Popup>
      )}
    </>
  );
};

export default function TrafficJamsView() {
  console.log("TrafficJamsView component rendering...");
  
  const [filters, setFilters] = useState({
    time: 'thismonth',
    level: 'all',
    length: 'all'
  });

  const handleFilterChange = (newFilters) => {
    console.log("Mudando filtros de congestionamento para:", newFilters);
    setFilters(newFilters);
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
      
      {/* Controle de filtros de congestionamento */}
      <TrafficFilterControl 
        currentFilter={filters} 
        onFilterChange={handleFilterChange} 
      />
      
      {/* Legenda de congestionamentos com contagem */}
      <TrafficLegendControl filters={filters} />
      
      {/* Camada WMS de congestionamentos */}
      <TrafficJamsLayer filters={filters} />
    </MapContainer>
  );
}