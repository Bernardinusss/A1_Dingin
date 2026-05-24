// ================= VARIABEL GLOBAL =================
let mymap;
let Beku;
let Pola;

// ================= DOM READY =================
document.addEventListener('DOMContentLoaded', function() {

    // Disclaimer
    document.getElementById('agreeBtn').addEventListener('click', function() {
        document.getElementById('disclaimerOverlay').style.display = 'none';
    });

    // Email Validation
    document.getElementById('enterWebgis').addEventListener('click', function() {
        const email = document.getElementById('emailInput');
        const error = document.getElementById('emailError');
        const emailValue = email.value.trim();

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (emailValue === '' || !emailPattern.test(emailValue)) {
            error.style.display = 'block';
            email.focus();
            return;
        }

        localStorage.setItem('userEmail', emailValue);

        const landing = document.getElementById('landingPage');
        landing.style.opacity = '0';
        landing.style.transition = '0.5s';

        setTimeout(() => {
            landing.style.display = 'none';
            if (mymap) {
                mymap.invalidateSize();
            }
        }, 500);
    });

    initMap();
});

// ================= MAP INITIALIZATION =================
function initMap() {
    mymap = L.map('map', {
        zoomControl: true,
        attributionControl: true
    }).setView([-7.6529, 110.6388], 16);

    // Basemaps
    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
    }).addTo(mymap);

    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles © Esri'
    });

    const carto = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CartoDB'
    });

    // Definisi Proyeksi UTM Zone 49S
    const utm49s = '+proj=utm +zone=49 +south +datum=WGS84 +units=m +no_defs';

    // 1. LAYER BIDANG TANAH (parsil beku.geojason)
    fetch('persil beku.geojson')
        .then(response => response.json())
        .then(data => {
            const geojsonProjected = proj4geojson(data, utm49s);
            
            Beku = L.geoJSON(geojsonProjected, {
                style: function(feature) {
                    const statusRaw = feature.properties.status || feature.properties.STATUS || '';
                    const statusHak = statusRaw.toString().toUpperCase().trim();
                    
                    let warnaPersil = '#a3a3a3'; 

                    if (statusHak.includes('GUNA BANGUNAN') || statusHak.includes('HGB')) { warnaPersil = '#2d57c7'; }
                    else if (statusHak.includes('MILIK')) { warnaPersil = '#f0a000'; }
                    else if (statusHak.includes('PAKAI')) { warnaPersil = '#24b34b'; }
                    else if (statusHak.includes('WAKAF')) { warnaPersil = '#8dc000'; }

                    return {
                        color: '#4a4a4a',
                        weight: 1,
                        fillColor: warnaPersil,
                        fillOpacity: 1
                    };
                },
                onEachFeature: function(feature, layer) {
    if (feature.properties) {
        const p = feature.properties;
        
        const fid = p.fid || p.FID || '-';
        const nop = p.d_nop || p.D_NOP || p.nop || p.NOP || '-';
        const blok = p.blok || p.BLOK || '-';
        const nomor = p.nomor || p.NOMOR || '-';
        const desa = p.desa || p.DESA || '-';
        const status = p.status || p.STATUS || '-';

        const isi = `
            <div style="font-family: 'Poppins', Arial, sans-serif; font-size: 13px; min-width: 240px; padding: 8px 0;">
                <div style="background: #6C6948; padding: 8px 12px; margin-bottom: 8px; border-radius: 4px; font-weight: 600; color: #ffffff;">
                    Informasi Bidang Tanah
                </div>
                
                <div style="padding: 0 8px;">
                    <div style="display: flex; margin-bottom: 6px;">
                        <span style="width: 85px; font-weight: 600; color: #444;">D_NOP</span>
                        <span style="flex: 1; color: #222;">${nop}</span>
                    </div>
                    <div style="display: flex; margin-bottom: 6px;">
                        <span style="width: 85px; font-weight: 600; color: #444;">BLOK</span>
                        <span style="flex: 1; color: #222;">${blok}</span>
                    </div>
                    <div style="display: flex; margin-bottom: 6px;">
                        <span style="width: 85px; font-weight: 600; color: #444;">NOMOR</span>
                        <span style="flex: 1; color: #222;">${nomor}</span>
                    </div>
                    <div style="display: flex; margin-bottom: 6px;">
                        <span style="width: 85px; font-weight: 600; color: #444;">DESA</span>
                        <span style="flex: 1; color: #222;">${desa}</span>
                    </div>
                    <div style="display: flex;">
                        <span style="width: 85px; font-weight: 600; color: #444;">STATUS</span>
                        <span style="flex: 1; color: #222; font-weight: 500;">${status}</span>
                    </div>
                </div>
            </div>
        `;

        layer.bindPopup(isi, {
            closeButton: true,
            className: 'custom-popup-beku',
            maxWidth: 280,
            minWidth: 240
        });
    }
}
            });
        })
        .catch(err => console.error("Gagal memuat parsil beku.geojason:", err));

       // 2. LAYER POLA RUANG (pola ruang.geojson) - FIX METADATA ATRIBUT & KOORDINAT
    fetch('pola ruang.geojson')
        .then(response => response.json())
        .then(data => {
            const geojsonProjected = proj4geojson(data, utm49s);
            
            Pola = L.geoJSON(geojsonProjected, {
                style: function(feature) {
                    // MEMBACA KOLOM ASLI GEOJSON: 'SUB_ZONA' atau 'RENCANA'
                    const properti = feature.properties;
                    const namaRaw = properti.SUB_ZONA || properti.SUB_zona || properti.rencana || properti.RENCANA || '';
                    const namaPola = namaRaw.toString().toUpperCase().trim();
                    
                    // Warna default jika ada zona tak dikenal (Abu-abu lembut)
                    let warnaPola = '#cbd5e1'; 

                    // LOGIKA PENCOCOKAN WARNA BERDASARKAN ATRIBUT 'SUB_ZONA'
                    if (namaPola === 'TANAMAN PANGAN' || namaPola.includes('PANGAN') || namaPola.includes('SAWAH')) { 
                        warnaPola = '#ccff33'; // Hijau Stabilo Rencana Tata Ruang
                    }
                    else if (namaPola.includes('SANGAT RENDAH')) { 
                        warnaPola = '#fff4c8'; // Krem Pucat Perumahan Kepadatan Sangat Rendah
                    }
                    else if (namaPola.includes('KEPADATAN RENDAH') || (namaPola.includes('RENDAH') && !namaPola.includes('SANGAT'))) { 
                        warnaPola = '#feff6e'; // Kuning Cerah Perumahan Kepadatan Rendah
                    }
                    else if (namaPola.includes('SEDANG')) { 
                        warnaPola = '#ffd900'; // Oranye Kuning Kepadatan Sedang
                    }
                    else if (namaPola.includes('PERDAGANGAN') || namaPola.includes('JASA')) { 
                        warnaPola = '#ffa6b8'; // Merah Jambu / Pink Perdagangan
                    }
                    else if (namaPola.includes('INDUSTRI')) { 
                        warnaPola = '#8e0900'; // Merah Marun Tua Kawasan Industri
                    }
                    else if (namaPola.includes('PERLINDUNGAN SETEMPAT') || namaPola.includes('SEMPADAN')) { 
                        warnaPola = '#00f381'; // Hijau Tua Perlindungan Setempat
                    }
                    else if (namaPola.includes('HORTIKULTURA')) { 
                        warnaPola = '#cbed50'; // Hijau Muda Komoditas Hortikultura
                    }
                    else if (namaPola.includes('MAKAM') || namaPola.includes('PEMAKAMAN')) { 
                        warnaPola = '#00ff00'; // Hijau Soft Area Pemakaman
                    }
                    else if (namaPola.includes('KELURAHAN')) { 
                        warnaPola = '#b794f4'; // Ungu Muda SPU Kelurahan
                    }
                    else if (namaPola.includes('KOTA')) { 
                        warnaPola = '#743eb5'; // Ungu Pekat SPU Kota
                    }
                    else if (namaPola.includes('RW')) { 
                        warnaPola = '#e9d5ff'; // Ungu Pastel SPU RW
                    }
                    else if (namaPola.includes('JALAN') || namaPola.includes('TRANSPORTASI')) { 
                        warnaPola = '#ea0000'; // Merah Transportasi / Jaringan Jalan
                    }
                    else if (namaPola === 'BADAN AIR' || namaPola.includes('SUNGAI') || namaPola.includes('DANAU')) { 
                        warnaPola = '#6db2e3'; // Biru Air Terbuka (Hanya aktif jika benar-benar Badan Air)
                    }

                    return {
                        color: '#475569',
                        weight: 1,
                        fillColor: warnaPola,
                        fillOpacity: 1
                    };
                },
                onEachFeature: function(feature, layer) {
                    if (feature.properties) {
                        const subZona = feature.properties.SUB_ZONA || '-';
                                                
                        // Informasi Popup Interaktif menampilkan data asli tabel atribut GeoJSON
                        layer.bindPopup(`
                            <div style="font-family: 'Poppins', Arial, sans-serif; font-size: 13px; min-width: 240px; padding: 8px 0;">
                                <div style="background: #6C6948; padding: 8px 12px; margin-bottom: 8px; border-radius: 4px; font-weight: 600; color: #ffffff;">
                                Informasi Pola Ruang
                            </div>

                            <div style="padding: 0 8px;">
                                <div style="display: flex; margin-bottom: 6px;">
                                <span style="width: 85px; font-weight: 600; color: #444;">SUB_ZONA</span>
                                <span style="flex: 1; color: #222;">${subZona}</span>
                            </div>
                        `);
                    }
                }
            });
        })
        .catch(err => console.error("Gagal memuat pola ruang.geojson:", err));

    // Layer Control Basemap
    const baseMaps = {
        "OpenStreetMap": osm,
        "Satellite": satellite,
        "CartoDB": carto
    };
    L.control.layers(baseMaps).addTo(mymap);

    // Scale Bar
    L.control.scale({
        position: 'bottomleft',
        metric: true,
        imperial: false,
        maxWidth: 200
    }).addTo(mymap);

    // Measure Control
    const measureControl = new L.Control.Measure({
        position: 'bottomright',
        primaryLengthUnit: 'meters',
        secondaryLengthUnit: 'kilometers',
        primaryAreaUnit: 'sqmeters',
        secondaryAreaUnit: 'hectares',
        activeColor: '#6c6948',
        completedColor: '#6c6948'
    });
    measureControl.addTo(mymap);

    mymap.on('measurestart', () => mymap.dragging.disable());
    mymap.on('measurefinish', () => mymap.dragging.enable());

    // ================= LAYER TOGGLE & LEGENDA =================
    document.getElementById('chkBeku').addEventListener('change', function() {
        if (this.checked && Beku) {
            Beku.addTo(mymap);
        } else if (Beku) {
            mymap.removeLayer(Beku);
        }
        updateLegenda();
    });

    document.getElementById('chkPola').addEventListener('change', function() {
        if (this.checked && Pola) {
            Pola.addTo(mymap);
        } else if (Pola) {
            mymap.removeLayer(Pola);
        }
        updateLegenda();
    });

    updateLegenda();
}

// ================= UPDATE VISIBILITAS LEGENDA =================
function updateLegenda() {
    const legendBeku = document.getElementById('legendBeku');
    const legendPola = document.getElementById('legendPola');

    if (legendBeku) legendBeku.style.display = 'none';
    if (legendPola) legendPola.style.display = 'none';

    if (mymap && Beku && mymap.hasLayer(Beku) && legendBeku) {
        legendBeku.style.display = 'block';
    }

    if (mymap && Pola && mymap.hasLayer(Pola) && legendPola) {
        legendPola.style.display = 'block';
    }
}

// ================= FUNGSI HELPER KOORDINAT UTM 49S =================
function proj4geojson(geojson, projectionDef) {
    const cloned = JSON.parse(JSON.stringify(geojson));
    cloned.features.forEach(feature => {
        if (feature.geometry && feature.geometry.coordinates) {
            feature.geometry.coordinates = transformCoords(feature.geometry.coordinates, feature.geometry.type, projectionDef);
        }
    });
    return cloned;
}

function transformCoords(coords, type, projectionDef) {
    if (type === "Point") {
        const lngLat = proj4(projectionDef, 'WGS84', [coords[0], coords[1]]);
        return [lngLat[0], lngLat[1]];
    } else if (type === "LineString" || type === "MultiPoint") {
        return coords.map(c => {
            const lngLat = proj4(projectionDef, 'WGS84', [c[0], c[1]]);
            return [lngLat[0], lngLat[1]];
        });
    } else if (type === "Polygon" || type === "MultiLineString") {
        return coords.map(ring => ring.map(c => {
            const lngLat = proj4(projectionDef, 'WGS84', [c[0], c[1]]);
            return [lngLat[0], lngLat[1]];
        }));
    } else if (type === "MultiPolygon") {
        return coords.map(polygon => polygon.map(ring => ring.map(c => {
            const lngLat = proj4(projectionDef, 'WGS84', [c[0], c[1]]);
            return [lngLat[0], lngLat[1]];
        })));
    }
    return coords;
}