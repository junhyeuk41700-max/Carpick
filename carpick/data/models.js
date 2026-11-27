/**
 * 카픽(CarPick) 차종 데이터베이스 (models.js)
 *
 * 구성:
 * - SCORE_LABELS: 6가지 가치 점수 한글 라벨 매핑
 * - CAR_MODELS: 국내 인기 중고차 10종 정보
 *   - scores (0~100점 기준):
 *     fuelEfficiency(연비), durability(내구성), maintenance(정비성),
 *     rideComfort(승차감), power(출력), design(디자인)
 *   - chronicIssues: 차종별 대표 고질병 (명칭, 심각도, 예상 수리비, 설명)
 */

const SCORE_LABELS = {
  fuelEfficiency: '연비',
  durability: '내구성',
  maintenance: '정비성',
  rideComfort: '승차감',
  power: '출력',
  design: '디자인',
};

const CAR_MODELS = [
  {
    id: 'avante-cn7',
    brand: '현대',
    name: '아반떼 (CN7)',
    generation: '7세대 (2020~2023)',
    segment: '준중형 세단',
    fuelType: '가솔린',
    engine: '1.6 스마트스트림 가솔린',
    priceRange: { min: 1400, max: 2150 },
    summary: '높은 연비와 뛰어난 정비성, 세련된 디자인으로 사회초년생과 출퇴근용으로 가장 인기가 높은 국민 준중형 세단',
    scores: {
      fuelEfficiency: 86,
      durability: 85,
      maintenance: 94,
      rideComfort: 74,
      power: 66,
      design: 88,
    },
    chronicIssues: [
      {
        name: 'IVT(무단변속기) 초기 저속 울컥거림',
        severity: '보통',
        estimatedCost: 'TCU 업데이트 무상 / 오일 교환 15~20만원',
        description: '2020~2021년 초기형 모델에서 저속 감속 시 울컥거림이나 변속기 소음이 발생할 수 있어 업데이트 이력 확인이 필요합니다.',
      },
      {
        name: '스마트스트림 1.6 엔진 오일 미세 감소',
        severity: '보통',
        estimatedCost: '보증 수리 대상 / 정기 점검 권장',
        description: '일부 초기 생산분에서 엔진 오일 소모 사례가 보고되어 출고 전 오일 레벨 및 정비 이력 확인이 좋습니다.',
      },
      {
        name: '도어 트림 및 A필러 미세 잡소리',
        severity: '낮음',
        estimatedCost: '10~20만원',
        description: '요철 주행 시 실내 플라스틱 트림 부위에서 간헐적인 진동음이 발생할 수 있습니다.',
      },
    ],
  },
  {
    id: 'sonata-dn8',
    brand: '현대',
    name: '쏘나타 (DN8)',
    generation: '8세대 (2019~2023)',
    segment: '중형 세단',
    fuelType: '가솔린',
    engine: '2.0 스마트스트림 가솔린',
    priceRange: { min: 1550, max: 2250 },
    summary: '넓은 실내 공간과 저렴한 유지·정비 비용으로 가성비가 뛰어난 실속형 중형 세단',
    scores: {
      fuelEfficiency: 78,
      durability: 79,
      maintenance: 90,
      rideComfort: 82,
      power: 72,
      design: 76,
    },
    chronicIssues: [
      {
        name: '스마트스트림 2.0 엔진 오일 소모 및 노킹',
        severity: '높음',
        estimatedCost: '보증 수리 / 유상 시 150~250만원',
        description: '초기형(2019~2020) 일부 차량에서 엔진 오일 감소 및 실린더 스크래치 이슈가 있어 내시경 점검 및 수리 이력 확인이 중요합니다.',
      },
      {
        name: '파노라마 선루프 및 C필러 잡소리',
        severity: '낮음',
        estimatedCost: '10~25만원',
        description: '기온 변화나 노면 충격 시 루프 레일 및 후면 트림에서 잡소리가 발생할 수 있습니다.',
      },
      {
        name: '버튼식 변속기(SBW) 스위치 접촉 불량',
        severity: '낮음',
        estimatedCost: '20~35만원',
        description: '장기간 사용 시 변속 버튼 반응 지연이나 간헐적 오류 메시지가 점등될 수 있습니다.',
      },
    ],
  },
  {
    id: 'grandeur-ig',
    brand: '현대',
    name: '더 뉴 그랜저 (IG)',
    generation: '6세대 페이스리프트 (2019~2022)',
    segment: '준대형 세단',
    fuelType: '가솔린',
    engine: '2.5 스마트스트림 가솔린',
    priceRange: { min: 2200, max: 3150 },
    summary: '압도적인 거래량과 넉넉한 뒷좌석, 부드러운 승차감을 갖춘 국내 부동의 베스트셀러 준대형 세단',
    scores: {
      fuelEfficiency: 70,
      durability: 80,
      maintenance: 88,
      rideComfort: 91,
      power: 80,
      design: 84,
    },
    chronicIssues: [
      {
        name: '2.5 GDi 엔진 오일 감소',
        severity: '높음',
        estimatedCost: '무상수리 대상 확인 / 유상 시 200~350만원',
        description: '더 뉴 그랜저 2.5 모델의 대표적 이슈로, 오일 소모 테스트 및 피스톤 링/쇼트블록 교체 이력을 반드시 확인해야 합니다.',
      },
      {
        name: '전륜 서스펜션(어퍼암/로어암) 하체 소음',
        severity: '보통',
        estimatedCost: '30~60만원',
        description: '주행거리 8만km 이상 차량에서 방지턱 통과 시 찌그덕거리는 하체 부싱 소음이 잦습니다.',
      },
      {
        name: 'MDPS(전동식 파워스티어링) 커플링 마모',
        severity: '낮음',
        estimatedCost: '15~30만원',
        description: '저속 조향 시 핸들에서 미세한 뚝 소리나 유격감이 느껴질 수 있습니다.',
      },
    ],
  },
  {
    id: 'k5-dl3',
    brand: '기아',
    name: 'K5 (DL3)',
    generation: '3세대 (2019~2023)',
    segment: '중형 세단',
    fuelType: '가솔린 터보',
    engine: '1.6 스마트스트림 가솔린 터보',
    priceRange: { min: 1750, max: 2600 },
    summary: '스포티한 패스트백 디자인과 1.6 터보의 경쾌한 주행 성능으로 젊은 층 선호도가 매우 높은 중형 세단',
    scores: {
      fuelEfficiency: 80,
      durability: 82,
      maintenance: 88,
      rideComfort: 80,
      power: 82,
      design: 94,
    },
    chronicIssues: [
      {
        name: '8단 자동변속기 저속 변속 충격',
        severity: '보통',
        estimatedCost: 'TCU 업데이트 무상 / 밸브바디 수리 시 40~70만원',
        description: '2~3단 구간 가감속 시 울컥거림이 발생할 수 있어 시운전 및 변속기 소프트웨어 업데이트 여부를 확인해야 합니다.',
      },
      {
        name: '엔진 마운트(미미) 노후화로 인한 정차 진동',
        severity: '보통',
        estimatedCost: '25~45만원',
        description: '주행거리 6~8만km 전후로 D단 정차 시 실내 진동이 커지는 경향이 있습니다.',
      },
      {
        name: '윈도우 크롬 몰딩 백화 및 들뜸',
        severity: '낮음',
        estimatedCost: '20~35만원',
        description: '외부 세차 약품 및 자외선 노출로 창문 주변 크롬 가니쉬가 변색될 수 있습니다.',
      },
    ],
  },
  {
    id: 'sorento-mq4',
    brand: '기아',
    name: '쏘렌토 (MQ4)',
    generation: '4세대 (2020~2023)',
    segment: '중형 SUV',
    fuelType: '하이브리드',
    engine: '1.6 터보 하이브리드',
    priceRange: { min: 3100, max: 4050 },
    summary: '우수한 하이브리드 연비와 넓은 공간, 균형 잡힌 디자인으로 패밀리 SUV 시장 1위를 지키는 모델',
    scores: {
      fuelEfficiency: 92,
      durability: 84,
      maintenance: 82,
      rideComfort: 85,
      power: 84,
      design: 90,
    },
    chronicIssues: [
      {
        name: '동절기 엔진 오일 증가 현상 (초기형 HEV)',
        severity: '높음',
        estimatedCost: 'ECU 업데이트 무상 / 오일 조기 교환 권장',
        description: '겨울철 단거리 반복 주행 시 연료가 엔진 오일에 유입되어 오일량이 늘어나는 이슈로, ECU 업데이트 완료 여부를 확인해야 합니다.',
      },
      {
        name: '통합열관리모듈(ITM) 냉각수 누수',
        severity: '보통',
        estimatedCost: '40~65만원',
        description: '냉각수 경고등 점등 또는 엔진룸 미세 누수가 발생할 수 있어 하부 점검이 권장됩니다.',
      },
      {
        name: '2열 시트 및 테일게이트 유격 소음',
        severity: '낮음',
        estimatedCost: '10~20만원',
        description: '거친 노면 주행 시 2열 폴딩 시트 고정부나 트렁크 도어에서 미세한 잡소리가 날 수 있습니다.',
      },
    ],
  },
  {
    id: 'carnival-ka4',
    brand: '기아',
    name: '카니발 (KA4)',
    generation: '4세대 (2020~2023)',
    segment: 'RV/미니밴',
    fuelType: '디젤',
    engine: '2.2 스마트스트림 디젤',
    priceRange: { min: 2700, max: 3600 },
    summary: '대체 불가능한 실내 공간과 다인승 활용성을 갖춘 대한민국 대표 패밀리카 및 레저용 미니밴',
    scores: {
      fuelEfficiency: 68,
      durability: 81,
      maintenance: 78,
      rideComfort: 87,
      power: 81,
      design: 82,
    },
    chronicIssues: [
      {
        name: '요소수 인젝터 결정화 및 DPF 막힘',
        severity: '높음',
        estimatedCost: '50~120만원',
        description: '시내 단거리 위주 운행 차량은 배기가스 후처리 장치 경고등 및 요소수 시스템 고장 위험이 높습니다.',
      },
      {
        name: '파워 슬라이딩 도어 롤러 마모 및 오작동',
        severity: '보통',
        estimatedCost: '25~50만원',
        description: '승하차 빈도가 높아 슬라이딩 레일 이물질 축적 및 롤러 마모로 인한 개폐 소음이나 걸림이 잦습니다.',
      },
      {
        name: '후륜 쇼크업소버 및 하체 부싱 조기 마모',
        severity: '보통',
        estimatedCost: '40~80만원',
        description: '차체 중량과 적재 하중이 커 7~10만km 이후 후륜 바운싱 및 하체 소음이 발생하기 쉽습니다.',
      },
    ],
  },
  {
    id: 'ray-pe',
    brand: '기아',
    name: '더 뉴 레이',
    generation: '1세대 1차 페이스리프트 (2018~2022)',
    segment: '경차',
    fuelType: '가솔린',
    engine: '1.0 카파 가솔린',
    priceRange: { min: 950, max: 1350 },
    summary: '경차 혜택을 누리면서도 높은 전고와 슬라이딩 도어로 압도적인 공간 실용성과 최저 유지비를 제공하는 도심형 박스카',
    scores: {
      fuelEfficiency: 84,
      durability: 86,
      maintenance: 96,
      rideComfort: 58,
      power: 45,
      design: 78,
    },
    chronicIssues: [
      {
        name: '점화코일 및 점화플러그 노후화 (엔진 부조)',
        severity: '보통',
        estimatedCost: '15~25만원',
        description: '6만km 전후로 정차 시 떨림이나 가속 불량이 발생할 수 있으나 부품 가격과 수리비가 매우 저렴합니다.',
      },
      {
        name: '조수석 슬라이딩 도어 롤러 소음',
        severity: '낮음',
        estimatedCost: '10~20만원',
        description: '슬라이딩 도어 하단 롤러 마모 시 개폐가 뻑뻑해지거나 끼익거리는 소음이 발생합니다.',
      },
      {
        name: '엔진 마운트 노후화로 인한 실내 진동',
        severity: '낮음',
        estimatedCost: '20~30만원',
        description: '3기통 엔진 특성상 엔진 마운트가 경화되면 아이들링 시 핸들과 시트로 진동이 크게 전달됩니다.',
      },
    ],
  },
  {
    id: 'seltos-sp2',
    brand: '기아',
    name: '셀토스 (SP2)',
    generation: '1세대 (2019~2022)',
    segment: '소형 SUV',
    fuelType: '가솔린 터보',
    engine: '1.6 감마 가솔린 터보',
    priceRange: { min: 1650, max: 2200 },
    summary: '탄탄한 디자인과 동급 대비 넓은 적재 공간, 시원한 터보 가속력을 갖춘 소형 SUV 부동의 1위 모델',
    scores: {
      fuelEfficiency: 79,
      durability: 76,
      maintenance: 86,
      rideComfort: 70,
      power: 79,
      design: 89,
    },
    chronicIssues: [
      {
        name: '7단 건식 DCT 저속 꿀렁거림 및 클러치 마모',
        severity: '높음',
        estimatedCost: '90~140만원 (클러치 세트 교환 시)',
        description: '정체 구간 주행이 많은 차량은 건식 듀얼클러치 과열 및 저속 출발 떨림이 발생할 수 있어 시운전 점검이 필수입니다.',
      },
      {
        name: '1.6 터보 로커암 커버 미세 누유',
        severity: '보통',
        estimatedCost: '20~35만원',
        description: '8만km 이상 주행 차량에서 가스켓 경화로 인한 엔진 상부 미세 오일 누유 여부를 확인해야 합니다.',
      },
      {
        name: '후륜 토션빔(2WD) 잔진동 및 하체 소음',
        severity: '낮음',
        estimatedCost: '30~50만원',
        description: '전륜구동(2WD) 모델은 후륜 토션빔 구조 특성상 요철 구간에서 뒷좌석 충격 전달이 다소 큰 편입니다.',
      },
    ],
  },
  {
    id: 'g80-rg3',
    brand: '제네시스',
    name: 'G80 (RG3)',
    generation: '3세대 (2020~2023)',
    segment: '프리미엄 준대형 세단',
    fuelType: '가솔린 터보',
    engine: '2.5 가솔린 터보',
    priceRange: { min: 3600, max: 4950 },
    summary: '최상급 정숙성과 고급스러운 내외장 디자인, 여유로운 후륜구동 주행 감각을 갖춘 국산 프리미엄 대표 세단',
    scores: {
      fuelEfficiency: 60,
      durability: 83,
      maintenance: 70,
      rideComfort: 96,
      power: 92,
      design: 95,
    },
    chronicIssues: [
      {
        name: '고압연료펌프(HPFP) 결함 및 시동 지연',
        severity: '높음',
        estimatedCost: '리콜 무상 / 유상 시 70~110만원',
        description: '냉간 시동 지연이나 주행 중 출력 저하 증상이 보고되어 연료펌프 리콜 조치 완료 여부를 반드시 확인해야 합니다.',
      },
      {
        name: '2.5T 엔진 정차 미세 진동 및 변속 이질감',
        severity: '보통',
        estimatedCost: '40~70만원 (엔진 마운트 교체 시)',
        description: '4기통 터보 특성상 엔진 마운트 노후 시 정차 진동이 유입되거나 저속 변속 충격이 느껴질 수 있습니다.',
      },
      {
        name: '전자제어 서스펜션(ECS) 및 소모품 유지비 부담',
        severity: '보통',
        estimatedCost: 'ECS 쇼바 개당 60~90만원',
        description: '프리미엄 차급 특성상 프리뷰 ECS 쇼크업소버, 대구경 타이어 및 브레이크 교체 비용이 일반 국산차 대비 높습니다.',
      },
    ],
  },
  {
    id: 'bmw-520i-g30',
    brand: 'BMW',
    name: '5시리즈 520i (G30)',
    generation: '7세대 (2018~2023)',
    segment: '수입 준대형 세단',
    fuelType: '가솔린 터보',
    engine: '2.0 B48 가솔린 터보',
    priceRange: { min: 3150, max: 4050 },
    summary: '탄탄한 고속 주행 안정성과 정교한 핸들링, 우수한 연비 균형으로 국내 수입 중고차 시장을 대표하는 프리미엄 세단',
    scores: {
      fuelEfficiency: 74,
      durability: 78,
      maintenance: 52,
      rideComfort: 92,
      power: 88,
      design: 91,
    },
    chronicIssues: [
      {
        name: 'B48 엔진 냉각수 누수 (오일필터 하우징·워터펌프·호스)',
        severity: '높음',
        estimatedCost: '80~180만원',
        description: '6~8만km 이후 플라스틱 냉각계통 부품 경화로 냉각수 누수가 빈번해 리프트 하부 점검 및 정비 이력 확인이 필수입니다.',
      },
      {
        name: '엔진 마운트(미미) 주저앉음으로 인한 진동',
        severity: '보통',
        estimatedCost: '60~100만원',
        description: '7만km 이상 주행 시 엔진 마운트 경화로 정차 중 진동과 시동 시 충격이 증가합니다.',
      },
      {
        name: '액티브 에어플랩(AAF) 고장 및 앰비언트 라이트 광량 저하',
        severity: '낮음',
        estimatedCost: '40~80만원',
        description: '전면 그릴 액티브 에어플랩 모터 오류로 엔진 경고등이 점등되거나 실내 무드등 일부가 어두워질 수 있습니다.',
      },
    ],
  },
];

// 브라우저 전역 및 Node.js 환경 호환 지원
if (typeof window !== 'undefined') {
  window.SCORE_LABELS = SCORE_LABELS;
  window.CAR_MODELS = CAR_MODELS;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SCORE_LABELS, CAR_MODELS };
}
