/* 《서울 지하철 직접 짓기》 — 실제 서울 좌표 데이터
   좌표는 실제 역 위경도(37.45–37.66°N, 126.80–127.14°E)를 그대로 쓴다.
   투영은 등거리 근사: 경도 1° ≈ 88.3 km, 위도 1° ≈ 111.2 km (서울 위도 기준). */
(function () {
  'use strict';
  const KM = 1000 / 26.5;         // 1 world unit = 26.5 m  →  1 km = 37.74 world units
  const projX = (lng) => (lng - 126.78) * 88.3 * KM;   // → world units
  const projY = (lat) => (37.685 - lat) * 111.2 * KM;

  // 공개 순서 = 배열 순서. 앞의 4개(금천구청·가산디지털단지·신도림·영등포)로 시작한다.
  const STATIONS = [
    { id: 'geumcheon',   name: '금천구청',     lat: 37.4569, lng: 126.8940, shape: 'circle' },
    { id: 'gasan',       name: '가산디지털단지', lat: 37.4811, lng: 126.8827, shape: 'square' },
    { id: 'sindorim',    name: '신도림',       lat: 37.5088, lng: 126.8913, shape: 'triangle' },
    { id: 'yeongdeungpo',name: '영등포',       lat: 37.5156, lng: 126.9076, shape: 'circle' },
    { id: 'yeouido',     name: '여의도',       lat: 37.5216, lng: 126.9242, shape: 'triangle' },
    { id: 'noryangjin',  name: '노량진',       lat: 37.5135, lng: 126.9420, shape: 'circle' },
    { id: 'sadang',      name: '사당',         lat: 37.4765, lng: 126.9816, shape: 'square' },
    { id: 'hapjeong',    name: '합정',         lat: 37.5495, lng: 126.9138, shape: 'circle' },
    { id: 'hongdae',     name: '홍대입구',     lat: 37.5568, lng: 126.9237, shape: 'diamond' },
    { id: 'sinchon',     name: '신촌',         lat: 37.5552, lng: 126.9369, shape: 'circle' },
    { id: 'gongdeok',    name: '공덕',         lat: 37.5440, lng: 126.9516, shape: 'square' },
    { id: 'seoulstn',    name: '서울역',       lat: 37.5559, lng: 126.9723, shape: 'triangle' },
    { id: 'cityhall',    name: '시청',         lat: 37.5657, lng: 126.9771, shape: 'circle' },
    { id: 'jongno3',     name: '종로3가',      lat: 37.5716, lng: 126.9918, shape: 'square' },
    { id: 'myeongdong',  name: '명동',         lat: 37.5609, lng: 126.9863, shape: 'diamond' },
    { id: 'expressbus',  name: '고속터미널',   lat: 37.5049, lng: 127.0049, shape: 'triangle' },
    { id: 'dongdaemun',  name: '동대문',       lat: 37.5714, lng: 127.0097, shape: 'circle' },
    { id: 'seoulnatl',   name: '교대',         lat: 37.4934, lng: 127.0141, shape: 'circle' },
    { id: 'gangnam',     name: '강남',         lat: 37.4979, lng: 127.0276, shape: 'triangle' },
    { id: 'wangsimni',   name: '왕십리',       lat: 37.5612, lng: 127.0371, shape: 'triangle' },
    { id: 'seongsu',     name: '성수',         lat: 37.5446, lng: 127.0560, shape: 'diamond' },
    { id: 'seolleung',   name: '선릉',         lat: 37.5045, lng: 127.0490, shape: 'square' },
    { id: 'samseong',    name: '삼성',         lat: 37.5088, lng: 127.0631, shape: 'circle' },
    { id: 'konkuk',      name: '건대입구',     lat: 37.5404, lng: 127.0692, shape: 'circle' },
    { id: 'jamsil',      name: '잠실',         lat: 37.5133, lng: 127.1001, shape: 'diamond' },
    { id: 'cheongnyangni', name: '청량리',     lat: 37.5802, lng: 127.0468, shape: 'square' },
    { id: 'suseo',       name: '수서',         lat: 37.4875, lng: 127.1018, shape: 'square' },
    { id: 'hoegi',       name: '회기',         lat: 37.5895, lng: 127.0576, shape: 'circle' },
    { id: 'gimpo',       name: '김포공항',     lat: 37.5624, lng: 126.8013, shape: 'diamond' },
    { id: 'nowon',       name: '노원',         lat: 37.6551, lng: 127.0614, shape: 'circle' }
  ].map((s, i) => Object.assign(s, { x: projX(s.lng), y: projY(s.lat), order: i }));

  const LINE_COLORS = [
    { no: '1', name: '1호선',   color: '#0052A4', ink: '#ffffff', course: '연천 – 인천 · 신창',   desc: '서울역에서 도심을 지나 청량리·회기까지' },
    { no: '2', name: '2호선',   color: '#00A84D', ink: '#ffffff', course: '시청 – 시청 (순환)',   desc: '도심과 강남을 한 바퀴 도는 초록 순환선' },
    { no: '3', name: '3호선',   color: '#EF7C1C', ink: '#ffffff', course: '대화 – 오금',         desc: '일산에서 도심을 지나 강남·수서로' },
    { no: '4', name: '4호선',   color: '#00A5DE', ink: '#ffffff', course: '진접 – 오이도',       desc: '노원에서 동대문·서울역을 거쳐 사당으로' },
    { no: '5', name: '5호선',   color: '#996CAC', ink: '#ffffff', course: '방화 – 하남검단산 · 마천', desc: '김포공항에서 여의도·종로·왕십리로' },
    { no: '7', name: '7호선',   color: '#747F00', ink: '#ffffff', course: '장암 – 석남',         desc: '노원에서 건대·강남·고속터미널을 잇는 올리브' },
    { no: '9', name: '9호선',   color: '#B29A66', ink: '#ffffff', course: '개화 – 중앙보훈병원', desc: '김포공항에서 여의도·고속터미널을 지나 강남으로' },
    { no: '신', name: '신분당선', color: '#D4003B', ink: '#ffffff', course: '신사 – 광교',         desc: '강남에서 남쪽으로 빠르게 달리는 빨간 급행' }
  ];

  // 한강 본류 중심선 (서 → 동). 실제 다리 위치를 기준으로 잡았다.
  const RIVER_MAIN = [
    [126.762, 37.644], [126.790, 37.618], [126.812, 37.600], [126.832, 37.588],
    [126.855, 37.575], [126.873, 37.563], [126.889, 37.557], [126.898, 37.550],
    [126.897, 37.539], [126.900, 37.533], [126.9125, 37.5405], [126.922, 37.538],
    [126.930, 37.536], [126.937, 37.5305], [126.945, 37.5235], [126.951, 37.519],
    [126.955, 37.514], [126.962, 37.5095], [126.968, 37.5075], [126.980, 37.507],
    [126.988, 37.5095], [126.996, 37.5135], [127.002, 37.520], [127.017, 37.5265],
    [127.027, 37.5305], [127.035, 37.533], [127.045, 37.5345], [127.052, 37.5335],
    [127.060, 37.532], [127.067, 37.5295], [127.076, 37.524], [127.084, 37.5185],
    [127.091, 37.521], [127.098, 37.5275], [127.105, 37.532], [127.111, 37.537],
    [127.120, 37.5405], [127.126, 37.544], [127.132, 37.548], [127.142, 37.553],
    [127.155, 37.562], [127.175, 37.574], [127.200, 37.590]
  ].map((p) => ({ x: projX(p[0]), y: projY(p[1]) }));

  // 샛강: 여의도 서쪽에서 갈라져 남쪽을 감돌아 동쪽에서 다시 합류한다.
  const RIVER_SAET = [
    [126.9105, 37.534], [126.9085, 37.527], [126.9105, 37.521], [126.9145, 37.5175],
    [126.922, 37.5155], [126.932, 37.5152], [126.9405, 37.5172], [126.947, 37.5205]
  ].map((p) => ({ x: projX(p[0]), y: projY(p[1]) }));

  // 여의도 섬 (종이색으로 덮는 타원)
  const ISLANDS = [
    { x: projX(126.9235), y: projY(37.5245), rx: 0.0122 * 88.3 * KM, ry: 0.0074 * 111.2 * KM, rot: -0.12 }
  ];

  const RIVER_WIDTH = 39;      // world units ≈ 1.03 km
  const SAET_WIDTH = 12;       // world units ≈ 0.32 km

  // 공원 · 산 (world 단위 타원 여러 개를 겹쳐 유기적인 모양으로 그린다)
  const PARKS = [
    { lat: 37.5512, lng: 126.9880, r: 1.05, name: '남산' },
    { lat: 37.628, lng: 126.985, r: 3.6, name: '북한산' },
    { lat: 37.655, lng: 126.945, r: 2.4, name: '북한산' },
    { lat: 37.445, lng: 126.958, r: 3.2, name: '관악산' },
    { lat: 37.437, lng: 127.040, r: 3.0, name: '청계산' },
    { lat: 37.5448, lng: 127.0380, r: 0.55, name: '서울숲' },
    { lat: 37.5205, lng: 127.1225, r: 1.05, name: '올림픽공원' },
    { lat: 37.5690, lng: 126.8875, r: 0.85, name: '월드컵공원' },
    { lat: 37.5258, lng: 126.9228, r: 0.42, name: '여의도공원' },
    { lat: 37.4918, lng: 126.9230, r: 0.45, name: '보라매공원' },
    { lat: 37.5225, lng: 126.9805, r: 0.42, name: '용산가족공원' },
    { lat: 37.5800, lng: 126.9700, r: 0.55, name: '경복궁' },
    { lat: 37.5750, lng: 126.9580, r: 0.6, name: '인왕산' },
    { lat: 37.4970, lng: 127.0530, r: 0.4, name: '도곡공원' },
    { lat: 37.5720, lng: 127.0700, r: 0.5, name: '어린이대공원' },
    { lat: 37.5370, lng: 127.0030, r: 0.5, name: '서빙고' }
  ];

  // 지명(구 이름) — 아주 옅게 지도 질감으로만 쓴다.
  const DISTRICTS = [
    ['강서구', 37.555, 126.832], ['양천구', 37.520, 126.862], ['구로구', 37.494, 126.866],
    ['금천구', 37.449, 126.918], ['영등포구', 37.522, 126.888], ['동작구', 37.498, 126.952],
    ['관악구', 37.470, 126.948], ['마포구', 37.562, 126.927], ['서대문구', 37.578, 126.938],
    ['은평구', 37.604, 126.918], ['종로구', 37.594, 126.988], ['중구', 37.556, 127.002],
    ['용산구', 37.534, 126.974], ['성동구', 37.553, 127.032], ['광진구', 37.551, 127.082],
    ['동대문구', 37.578, 127.042], ['중랑구', 37.596, 127.080], ['노원구', 37.648, 127.082],
    ['강북구', 37.638, 127.020], ['성북구', 37.603, 127.018], ['서초구', 37.474, 126.996],
    ['강남구', 37.519, 127.040], ['송파구', 37.505, 127.118], ['강동구', 37.553, 127.140]
  ].map((d) => ({ name: d[0], x: projX(d[2]), y: projY(d[1]) }));

  // 표제 화면 뒤에서 달리는 서울 실제 노선을 닮은 시범 노선 (전부 실제 역)
  const DEMO_LINES = [
    { ci: 1, loop: true,  st: ['cityhall', 'dongdaemun', 'wangsimni', 'seongsu', 'konkuk', 'jamsil', 'samseong', 'seolleung', 'gangnam', 'seoulnatl', 'sadang', 'sindorim', 'hapjeong', 'hongdae', 'sinchon'] },
    { ci: 0, loop: false, st: ['geumcheon', 'gasan', 'sindorim', 'yeongdeungpo', 'noryangjin', 'seoulstn', 'cityhall', 'jongno3', 'dongdaemun', 'cheongnyangni', 'hoegi'] },
    { ci: 4, loop: false, st: ['gimpo', 'yeouido', 'gongdeok', 'jongno3', 'wangsimni'] },
    { ci: 3, loop: false, st: ['nowon', 'cheongnyangni', 'dongdaemun', 'myeongdong', 'seoulstn', 'sadang'] },
    { ci: 2, loop: false, st: ['jongno3', 'myeongdong', 'expressbus', 'seoulnatl', 'suseo'] },
    { ci: 7, loop: false, st: ['gangnam', 'seolleung', 'samseong', 'jamsil'] }
  ];

  window.METRO_DATA = {
    STATIONS, LINE_COLORS, RIVER_MAIN, RIVER_SAET, ISLANDS, RIVER_WIDTH, SAET_WIDTH,
    PARKS, DISTRICTS, DEMO_LINES, projX, projY, KM,
    WORLD: { x0: -480, y0: -800, w: 2040, h: 2500 },
    START_COUNT: 4,
    OVER_CAP: 6,        // 이보다 많아지면 붐빔 시작 (챌린지)
    QUEUE_CAP: 10
  };
})();
