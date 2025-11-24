import React, { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, useMap, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const ALERTS_LAYER = import.meta.env.VITE_ALERTS_LAYER;
const JAMS_LAYER = import.meta.env.VITE_JAMS_LAYER;

const MapInitializer = () => {
  const map = useMap();

  useEffect(() => {
    if (map) {
      setTimeout(() => {
        map.invalidateSize();
        console.log("Mapa Combinado redimensionado");
      }, 100);
    }
  }, [map]);

  return null;
};

// Componente de controle de filtros
const CombinedFilterControl = ({ filters, onFilterChange }) => {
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
        div.style.minWidth = '220px';
        div.style.maxHeight = '500px';
        div.style.overflowY = 'auto';

        div.innerHTML = `
          <div style="margin-bottom: 8px; border-bottom: 2px solid #1976d2; padding-bottom: 5px;">
            <strong style="color: #1976d2;">Filtros da Visualização</strong>
          </div>
          
          <!-- Filtro de Status Ativo -->
          <div style="margin-bottom: 8px;">
            <strong>Status:</strong>
          </div>
          <select id="active-status-filter" style="width: 100%; padding: 4px; margin-bottom: 10px;">
            <option value="active">Apenas Ativos</option>
            <option value="inactive">Apenas Inativos</option>
            <option value="all">Todos (Ativos e Inativos)</option>
          </select>
          
          <!-- Filtro Temporal -->
          <div style="margin-bottom: 8px;">
            <strong>Período:</strong>
          </div>
          <select id="time-filter-select" style="width: 100%; padding: 4px; margin-bottom: 10px;">
            <option value="thismonth">Mês Atual</option>
            <option value="3months">Últimos 3 Meses</option>
            <option value="6months" selected>Últimos 6 Meses</option>
            <option value="thisyear">Este Ano</option>
            <option value="all">Todos os Períodos</option>
          </select>
          
          <!-- Seletor de Camadas -->
          <div style="margin-bottom: 8px; border-top: 1px solid #ddd; padding-top: 10px;">
            <strong>Camadas Visíveis:</strong>
          </div>
          <div style="margin-bottom: 10px;">
            <label style="display: flex; align-items: center; margin-bottom: 5px; cursor: pointer;">
              <input type="checkbox" id="show-alerts" checked style="margin-right: 5px;">
              <span>📍 Alertas (Pontos)</span>
            </label>
            <label style="display: flex; align-items: center; cursor: pointer;">
              <input type="checkbox" id="show-jams" checked style="margin-right: 5px;">
              <span>🚗 Congestionamentos (Linhas)</span>
            </label>
          </div>
          
          <!-- Filtros de Alertas -->
          <div id="alerts-filters" style="border-top: 1px solid #ddd; padding-top: 10px; margin-bottom: 10px;">
            <div style="margin-bottom: 8px;">
              <strong style="color: #1976d2;">Filtros de Alertas:</strong>
            </div>
            <div style="margin-bottom: 5px;">
              <label style="font-size: 11px;">Tipo de Alerta:</label>
            </div>
            <select id="alert-type-filter" style="width: 100%; padding: 4px; margin-bottom: 5px;">
              <option value="all">Todos os Tipos</option>
              <option value="ACCIDENT">Acidentes</option>
              <option value="JAM">Congestionamentos</option>
              <option value="HAZARD">Perigos</option>
              <option value="WEATHERHAZARD">Perigos Climáticos</option>
            </select>
          </div>
          
          <!-- Filtros de Jams -->
          <div id="jams-filters" style="border-top: 1px solid #ddd; padding-top: 10px;">
            <div style="margin-bottom: 8px;">
              <strong style="color: #ff5722;">Filtros de Congestionamentos:</strong>
            </div>
            <div style="margin-bottom: 5px;">
              <label style="font-size: 11px;">Nível:</label>
            </div>
            <select id="jam-level-filter" style="width: 100%; padding: 4px; margin-bottom: 5px;">
              <option value="all">Todos os Níveis</option>
              <option value="0">Livre (0)</option>
              <option value="1">Leve (1)</option>
              <option value="2">Moderado (2)</option>
              <option value="3">Pesado (3)</option>
              <option value="4">Parado (4)</option>
              <option value="5">Bloqueado (5)</option>
            </select>
            <div style="margin-bottom: 5px;">
              <label style="font-size: 11px;">Comprimento Mínimo:</label>
            </div>
            <select id="jam-length-filter" style="width: 100%; padding: 4px;">
              <option value="all">Qualquer Tamanho</option>
              <option value="100">Acima de 100m</option>
              <option value="500">Acima de 500m</option>
              <option value="1000">Acima de 1km</option>
              <option value="2000">Acima de 2km</option>
            </select>
          </div>
        `;

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        const activeStatusFilter = div.querySelector('#active-status-filter');
        const timeSelect = div.querySelector('#time-filter-select');
        const showAlerts = div.querySelector('#show-alerts');
        const showJams = div.querySelector('#show-jams');
        const alertTypeFilter = div.querySelector('#alert-type-filter');
        const jamLevelFilter = div.querySelector('#jam-level-filter');
        const jamLengthFilter = div.querySelector('#jam-length-filter');
        
        activeStatusFilter.value = filters.activeStatus;
        timeSelect.value = filters.time;
        showAlerts.checked = filters.showAlerts;
        showJams.checked = filters.showJams;
        alertTypeFilter.value = filters.alertType;
        jamLevelFilter.value = filters.jamLevel;
        jamLengthFilter.value = filters.jamLength;
        
        const updateFilters = () => {
          onFilterChange({
            activeStatus: activeStatusFilter.value,
            time: timeSelect.value,
            showAlerts: showAlerts.checked,
            showJams: showJams.checked,
            alertType: alertTypeFilter.value,
            jamLevel: jamLevelFilter.value,
            jamLength: jamLengthFilter.value
          });
        };

        activeStatusFilter.addEventListener('change', updateFilters);
        timeSelect.addEventListener('change', updateFilters);
        showAlerts.addEventListener('change', updateFilters);
        showJams.addEventListener('change', updateFilters);
        alertTypeFilter.addEventListener('change', updateFilters);
        jamLevelFilter.addEventListener('change', updateFilters);
        jamLengthFilter.addEventListener('change', updateFilters);

        return div;
      }
    });

    const filterControl = new FilterControl({ position: 'topright' });
    filterControl.addTo(map);

    return () => {
      map.removeControl(filterControl);
    };
  }, [map, filters, onFilterChange]);

  return null;
};

// Componente de legenda combinada
const CombinedLegendControl = ({ filters }) => {
  const map = useMap();
  const [alertCounts, setAlertCounts] = useState({});
  const [jamCounts, setJamCounts] = useState({});
  const [loading, setLoading] = useState(true);

  // Buscar contagens
  useEffect(() => {
    const fetchCounts = async () => {
      setLoading(true);
      try {
        const now = new Date();
        let cqlFilter = null;
        
        // Criar filtro temporal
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

        // Buscar alertas se visível
        if (filters.showAlerts) {
          let alertFilter = cqlFilter;
          
          // Adicionar filtro is_active baseado na seleção do usuário
          if (filters.activeStatus === 'active') {
            const activeFilter = "is_active = true";
            if (alertFilter) {
              alertFilter += ` AND ${activeFilter}`;
            } else {
              alertFilter = activeFilter;
            }
          } else if (filters.activeStatus === 'inactive') {
            const inactiveFilter = "is_active = false";
            if (alertFilter) {
              alertFilter += ` AND ${inactiveFilter}`;
            } else {
              alertFilter = inactiveFilter;
            }
          }
          // Se activeStatus === 'all', não adiciona filtro de is_active
          
          if (filters.alertType && filters.alertType !== 'all') {
            alertFilter += ` AND type = '${filters.alertType}'`;
          }

          let alertsUrl = `/geoserver/waze/wfs?service=WFS&version=1.1.0&request=GetFeature&typeName=${ALERTS_LAYER}&outputFormat=application/json&propertyName=type`;
          if (alertFilter) {
            alertsUrl += `&CQL_FILTER=${encodeURIComponent(alertFilter)}`;
          }

          const alertsResponse = await fetch(alertsUrl);
          if (alertsResponse.ok) {
            const alertsData = await alertsResponse.json();
            const countMap = {};
            alertsData.features.forEach(feature => {
              const type = feature.properties.type || 'UNKNOWN';
              countMap[type] = (countMap[type] || 0) + 1;
            });
            setAlertCounts(countMap);
          }
        }

        // Buscar jams se visível
        if (filters.showJams) {
          let jamFilter = cqlFilter;
          
          // Adicionar filtro is_active baseado na seleção do usuário
          if (filters.activeStatus === 'active') {
            const activeFilter = "is_active = true";
            if (jamFilter) {
              jamFilter += ` AND ${activeFilter}`;
            } else {
              jamFilter = activeFilter;
            }
          } else if (filters.activeStatus === 'inactive') {
            const inactiveFilter = "is_active = false";
            if (jamFilter) {
              jamFilter += ` AND ${inactiveFilter}`;
            } else {
              jamFilter = inactiveFilter;
            }
          }
          // Se activeStatus === 'all', não adiciona filtro de is_active
          if (filters.jamLevel && filters.jamLevel !== 'all') {
            jamFilter += ` AND level = ${filters.jamLevel}`;
          }
          if (filters.jamLength && filters.jamLength !== 'all') {
            jamFilter += ` AND length >= ${filters.jamLength}`;
          }

          let jamsUrl = `/geoserver/waze/wfs?service=WFS&version=1.1.0&request=GetFeature&typeName=${JAMS_LAYER}&outputFormat=application/json&propertyName=level,length`;
          if (jamFilter) {
            jamsUrl += `&CQL_FILTER=${encodeURIComponent(jamFilter)}`;
          }

          const jamsResponse = await fetch(jamsUrl);
          if (jamsResponse.ok) {
            const jamsData = await jamsResponse.json();
            const countMap = {};
            const lengthMap = {};
            jamsData.features.forEach(feature => {
              const level = feature.properties.level || 0;
              const length = feature.properties.length || 0;
              countMap[level] = (countMap[level] || 0) + 1;
              lengthMap[level] = (lengthMap[level] || 0) + length;
            });
            setJamCounts({ count: countMap, length: lengthMap });
          }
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
        div.id = 'combined-legend-container';
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '11px';
        div.style.maxWidth = '280px';
        div.style.maxHeight = '500px';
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
    const container = document.getElementById('combined-legend-container');
    if (!container) return;

    if (loading) {
      container.innerHTML = `
        <div style="margin-bottom: 8px;">
          <strong>Legenda:</strong>
        </div>
        <div style="color: #999; font-style: italic;">
          Carregando...
        </div>
      `;
      return;
    }

    let html = `
      <div style="margin-bottom: 8px; border-bottom: 2px solid #1976d2; padding-bottom: 5px;">
        <strong style="color: #1976d2;">Legenda Combinada</strong>
      </div>
    `;

    // Alertas
    if (filters.showAlerts) {
      const totalAlerts = Object.values(alertCounts).reduce((a, b) => a + b, 0);
      html += `
        <div style="margin-top: 10px; margin-bottom: 8px; padding-bottom: 5px; border-bottom: 1px solid #ddd;">
          <strong style="color: #1976d2;">📍 Alertas: ${totalAlerts}</strong>
        </div>
      `;

      const alertTypes = {
        'ACCIDENT': { color: '#ff0000', label: 'Acidentes' },
        'JAM': { color: '#ff8800', label: 'Congestionamentos' },
        'HAZARD': { color: '#00ff37', label: 'Perigos' },
        'WEATHERHAZARD': { color: '#f7099c', label: 'Perigos Climáticos' }
      };

      Object.entries(alertTypes).forEach(([type, info]) => {
        const count = alertCounts[type] || 0;
        html += `
          <div style="display: flex; align-items: center; margin-bottom: 6px; padding: 3px;">
            <div style="
              width: 12px; 
              height: 12px; 
              background-color: ${info.color}; 
              border: 1px solid #232323;
              border-radius: 50%;
              margin-right: 6px;
            "></div>
            <div style="flex: 1; font-size: 10px;">${info.label}</div>
            <div style="font-weight: bold; color: ${count > 0 ? '#1976d2' : '#999'}; font-size: 11px;">
              ${count}
            </div>
          </div>
        `;
      });
    }

    // Jams
    if (filters.showJams) {
      const totalJams = Object.values(jamCounts.count || {}).reduce((a, b) => a + b, 0);
      const totalKm = Object.values(jamCounts.length || {}).reduce((a, b) => a + b, 0) / 1000;
      
      html += `
        <div style="margin-top: 10px; margin-bottom: 8px; padding-bottom: 5px; border-bottom: 1px solid #ddd;">
          <strong style="color: #ff5722;">🚗 Congestionamentos: ${totalJams}</strong>
          <div style="font-size: 9px; color: #666; margin-top: 2px;">
            Extensão: ${totalKm.toFixed(1)} km
          </div>
        </div>
      `;

      const levelInfo = {
        0: { color: '#4CAF50', label: 'Livre' },
        1: { color: '#8BC34A', label: 'Leve' },
        2: { color: '#FFC107', label: 'Moderado' },
        3: { color: '#FF9800', label: 'Pesado' },
        4: { color: '#F44336', label: 'Parado' },
        5: { color: '#9C27B0', label: 'Bloqueado' }
      };

      [0, 1, 2, 3, 4, 5].forEach(level => {
        const count = (jamCounts.count || {})[level] || 0;
        const length = (jamCounts.length || {})[level] || 0;
        const info = levelInfo[level];
        
        html += `
          <div style="display: flex; align-items: center; margin-bottom: 6px; padding: 3px;">
            <div style="
              width: 16px; 
              height: 3px; 
              background-color: ${info.color}; 
              border: 1px solid #232323;
              border-radius: 2px;
              margin-right: 6px;
            "></div>
            <div style="flex: 1;">
              <div style="font-size: 10px;">${info.label} (${level})</div>
              <div style="font-size: 8px; color: #666;">${(length/1000).toFixed(1)} km</div>
            </div>
            <div style="font-weight: bold; color: ${count > 0 ? info.color : '#999'}; font-size: 11px;">
              ${count}
            </div>
          </div>
        `;
      });
    }

    container.innerHTML = html;
  }, [filters, alertCounts, jamCounts, loading]);

  return null;
};

// Componente de camadas WMS combinadas
const CombinedLayers = ({ filters }) => {
  const map = useMap();
  const alertsLayerRef = useRef(null);
  const jamsLayerRef = useRef(null);
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [popupPosition, setPopupPosition] = useState(null);
  const [featureType, setFeatureType] = useState(null);

  // Criar filtro CQL temporal
  const createTimeFilter = () => {
    const now = new Date();
    let cqlFilter = null;
    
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
    
    return cqlFilter;
  };

  useEffect(() => {
    if (!map) return;

    // Remover camadas anteriores
    if (alertsLayerRef.current) {
      map.removeLayer(alertsLayerRef.current);
    }
    if (jamsLayerRef.current) {
      map.removeLayer(jamsLayerRef.current);
    }

    const timeFilter = createTimeFilter();

    // Criar camada de alertas
    if (filters.showAlerts) {
      let alertFilter = timeFilter;
      
      // Adicionar filtro is_active baseado na seleção do usuário
      if (filters.activeStatus === 'active') {
        const activeFilter = "is_active = true";
        if (alertFilter) {
          alertFilter += ` AND ${activeFilter}`;
        } else {
          alertFilter = activeFilter;
        }
      } else if (filters.activeStatus === 'inactive') {
        const inactiveFilter = "is_active = false";
        if (alertFilter) {
          alertFilter += ` AND ${inactiveFilter}`;
        } else {
          alertFilter = inactiveFilter;
        }
      }
      // Se activeStatus === 'all', não adiciona filtro de is_active
      
      if (filters.alertType && filters.alertType !== 'all') {
        alertFilter += ` AND type = '${filters.alertType}'`;
      }

      const alertsOptions = {
        layers: ALERTS_LAYER,
        format: 'image/png',
        transparent: true,
        version: '1.1.1',
        attribution: 'Waze Alerts',
        maxZoom: 18,
        minZoom: 2,
        tileSize: 256,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 2
      };

      if (alertFilter) {
        alertsOptions.cql_filter = alertFilter;
      }

      alertsLayerRef.current = L.tileLayer.wms('/geoserver/waze/wms', alertsOptions);
      alertsLayerRef.current.addTo(map);
      console.log('Camada de alertas adicionada com filtro:', alertFilter);
    }

    // Criar camada de jams
    if (filters.showJams) {
      let jamFilter = timeFilter;
      
      // Adicionar filtro is_active baseado na seleção do usuário
      if (filters.activeStatus === 'active') {
        const activeFilter = "is_active = true";
        if (jamFilter) {
          jamFilter += ` AND ${activeFilter}`;
        } else {
          jamFilter = activeFilter;
        }
      } else if (filters.activeStatus === 'inactive') {
        const inactiveFilter = "is_active = false";
        if (jamFilter) {
          jamFilter += ` AND ${inactiveFilter}`;
        } else {
          jamFilter = inactiveFilter;
        }
      }
      // Se activeStatus === 'all', não adiciona filtro de is_active
      
      if (filters.jamLevel && filters.jamLevel !== 'all') {
        jamFilter += ` AND level = ${filters.jamLevel}`;
      }
      if (filters.jamLength && filters.jamLength !== 'all') {
        jamFilter += ` AND length >= ${filters.jamLength}`;
      }

      const jamsOptions = {
        layers: JAMS_LAYER,
        format: 'image/png',
        transparent: true,
        version: '1.1.1',
        attribution: 'Waze Traffic',
        maxZoom: 18,
        minZoom: 2,
        tileSize: 256,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 2
      };

      if (jamFilter) {
        jamsOptions.cql_filter = jamFilter;
      }

      jamsLayerRef.current = L.tileLayer.wms('/geoserver/waze/wms', jamsOptions);
      jamsLayerRef.current.addTo(map);
      console.log('Camada de jams adicionada com filtro:', jamFilter);
    }

    // Handler de clique
    const handleMapClick = async (e) => {
      const point = map.latLngToContainerPoint(e.latlng);
      const size = map.getSize();
      const bounds = map.getBounds();
      const bbox = bounds.toBBoxString();

      // Tentar buscar alertas primeiro
      if (filters.showAlerts) {
        let alertFilter = timeFilter;
        
        // Adicionar filtro is_active baseado na seleção do usuário
        if (filters.activeStatus === 'active') {
          const activeFilter = "is_active = true";
          if (alertFilter) {
            alertFilter += ` AND ${activeFilter}`;
          } else {
            alertFilter = activeFilter;
          }
        } else if (filters.activeStatus === 'inactive') {
          const inactiveFilter = "is_active = false";
          if (alertFilter) {
            alertFilter += ` AND ${inactiveFilter}`;
          } else {
            alertFilter = inactiveFilter;
          }
        }
        // Se activeStatus === 'all', não adiciona filtro de is_active
        
        if (filters.alertType && filters.alertType !== 'all') {
          alertFilter += ` AND type = '${filters.alertType}'`;
        }

        let alertUrl = `/geoserver/waze/wms?` +
          `SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&` +
          `LAYERS=${ALERTS_LAYER}&QUERY_LAYERS=${ALERTS_LAYER}&` +
          `INFO_FORMAT=application/json&FEATURE_COUNT=10&` +
          `X=${Math.floor(point.x)}&Y=${Math.floor(point.y)}&` +
          `SRS=EPSG:4326&WIDTH=${size.x}&HEIGHT=${size.y}&` +
          `BBOX=${bbox}`;

        if (alertFilter) {
          alertUrl += `&CQL_FILTER=${encodeURIComponent(alertFilter)}`;
        }

        const alertResponse = await fetch(alertUrl);
        if (alertResponse.ok) {
          const alertData = await alertResponse.json();
          if (alertData.features && alertData.features.length > 0) {
            setSelectedFeature(alertData.features[0]);
            setPopupPosition(e.latlng);
            setFeatureType('alert');
            return;
          }
        }
      }

      // Se não encontrou alerta, tentar buscar jam
      if (filters.showJams) {
        let jamFilter = timeFilter;
        
        // Adicionar filtro is_active baseado na seleção do usuário
        if (filters.activeStatus === 'active') {
          const activeFilter = "is_active = true";
          if (jamFilter) {
            jamFilter += ` AND ${activeFilter}`;
          } else {
            jamFilter = activeFilter;
          }
        } else if (filters.activeStatus === 'inactive') {
          const inactiveFilter = "is_active = false";
          if (jamFilter) {
            jamFilter += ` AND ${inactiveFilter}`;
          } else {
            jamFilter = inactiveFilter;
          }
        }
        // Se activeStatus === 'all', não adiciona filtro de is_active
        
        if (filters.jamLevel && filters.jamLevel !== 'all') {
          jamFilter += ` AND level = ${filters.jamLevel}`;
        }
        if (filters.jamLength && filters.jamLength !== 'all') {
          jamFilter += ` AND length >= ${filters.jamLength}`;
        }

        let jamUrl = `/geoserver/waze/wms?` +
          `SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&` +
          `LAYERS=${JAMS_LAYER}&QUERY_LAYERS=${JAMS_LAYER}&` +
          `INFO_FORMAT=application/json&FEATURE_COUNT=10&` +
          `X=${Math.floor(point.x)}&Y=${Math.floor(point.y)}&` +
          `SRS=EPSG:4326&WIDTH=${size.x}&HEIGHT=${size.y}&` +
          `BBOX=${bbox}`;

        if (jamFilter) {
          jamUrl += `&CQL_FILTER=${encodeURIComponent(jamFilter)}`;
        }

        const jamResponse = await fetch(jamUrl);
        if (jamResponse.ok) {
          const jamData = await jamResponse.json();
          if (jamData.features && jamData.features.length > 0) {
            setSelectedFeature(jamData.features[0]);
            setPopupPosition(e.latlng);
            setFeatureType('jam');
          }
        }
      }
    };

    map.on('click', handleMapClick);

    return () => {
      if (alertsLayerRef.current) {
        map.removeLayer(alertsLayerRef.current);
      }
      if (jamsLayerRef.current) {
        map.removeLayer(jamsLayerRef.current);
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
            setFeatureType(null);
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
              <div>
                <strong style={{ color: featureType === 'alert' ? '#1976d2' : '#ff5722' }}>
                  {featureType === 'alert' ? '📍 Alerta' : '🚗 Congestionamento'}
                </strong>
                {featureType === 'alert' && selectedFeature.properties.type && (
                  <div style={{ fontSize: '11px', color: '#666', marginTop: '2px' }}>
                    {selectedFeature.properties.type}
                  </div>
                )}
                {featureType === 'jam' && selectedFeature.properties.level !== undefined && (
                  <div style={{ fontSize: '11px', color: '#666', marginTop: '2px' }}>
                    Nível {selectedFeature.properties.level}
                  </div>
                )}
              </div>
            </div>
            
            <div style={{
              padding: '1rem',
              maxHeight: '300px',
              overflowY: 'auto'
            }}>
              {Object.entries(selectedFeature.properties || {}).map(([key, value]) => {
                if (value !== null && value !== undefined && value !== '' && !key.toLowerCase().includes('id')) {
                  let displayValue = value;
                  let displayKey = key;

                  if (featureType === 'jam') {
                    if (key === 'length') {
                      displayValue = `${(value / 1000).toFixed(2)} km`;
                      displayKey = 'Comprimento';
                    } else if (key === 'delay') {
                      displayValue = `${Math.round(value / 60)} minutos`;
                      displayKey = 'Atraso';
                    } else if (key === 'speed' || key === 'speed_kmh') {
                      displayValue = `${value} km/h`;
                      displayKey = 'Velocidade';
                    } else if (key === 'level') {
                      const levels = {0: 'Livre', 1: 'Leve', 2: 'Moderado', 3: 'Pesado', 4: 'Parado', 5: 'Bloqueado'};
                      displayValue = `${value} - ${levels[value] || 'Desconhecido'}`;
                      displayKey = 'Nível';
                    }
                  }

                  if (key === 'ts') {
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
                        marginBottom: '0.5rem',
                        padding: '0.25rem 0'
                      }}
                    >
                      <span style={{ fontWeight: 'bold', color: '#1976d2' }}>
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

export default function CombinedView() {
  console.log("CombinedView component rendering...");
  
  const [filters, setFilters] = useState({
    time: 'thismonth',
    showAlerts: true,
    showJams: true,
    alertType: 'all',
    jamLevel: 'all',
    jamLength: 'all',
    activeStatus: 'active' // 'active', 'inactive', 'all'
  });

  const handleFilterChange = (newFilters) => {
    console.log("Mudando filtros:", newFilters);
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
      
      <CombinedFilterControl 
        filters={filters} 
        onFilterChange={handleFilterChange} 
      />
      
      <CombinedLegendControl filters={filters} />
      
      <CombinedLayers filters={filters} />
    </MapContainer>
  );
}
