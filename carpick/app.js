/**
 * 카픽(CarPick) 메인 애플리케이션 (app.js)
 *
 * 구성:
 * - 1번 탭 '맞춤 차종 추천':
 *   - 예산 범위(최소~최대) 필터링 & 6가지 가치 중요도(1~10점) 가중치 매칭
 *   - 상위 3개 차종 카드 렌더링 (차종명, 매칭률, 대표 고질병 요약, 예시 매물 보기 버튼)
 * - 2번 탭 '예시 매물 보기':
 *   - 선택한 modelId(또는 전체 차종) 매물 조회
 *   - 상단 필터: 최소 연식, 최대 주행거리, 무사고만 보기, 보증 가능 매물만 보기
 *   - 안전/예산 처리: 침수·프레임 손상 매물 자동 제외(토글 가능) 및 예산 초과/위험 경고 뱃지 표시
 *   - 외부 매물 URL 이동 버튼
 */

(function initCarPick() {
  const BUDGET_LIMIT = { min: 500, max: 6000, step: 100 };

  const SCORE_META = [
    { key: 'fuelEfficiency', label: '연비', hint: '유류비 절감' },
    { key: 'durability', label: '내구성', hint: '잔고장·신뢰성' },
    { key: 'maintenance', label: '정비성', hint: '부품·수리비' },
    { key: 'rideComfort', label: '승차감', hint: '정숙성·안락함' },
    { key: 'power', label: '출력', hint: '가속·주행성능' },
    { key: 'design', label: '디자인', hint: '외관·실내 스타일' },
  ];

  const WEIGHT_PRESETS = {
    balanced: {
      fuelEfficiency: 5,
      durability: 5,
      maintenance: 5,
      rideComfort: 5,
      power: 5,
      design: 5,
    },
    economy: {
      fuelEfficiency: 10,
      durability: 9,
      maintenance: 10,
      rideComfort: 4,
      power: 2,
      design: 4,
    },
    family: {
      fuelEfficiency: 7,
      durability: 9,
      maintenance: 7,
      rideComfort: 10,
      power: 5,
      design: 6,
    },
    driving: {
      fuelEfficiency: 3,
      durability: 6,
      maintenance: 3,
      rideComfort: 8,
      power: 10,
      design: 10,
    },
  };

  const SEVERITY_ORDER = { 높음: 3, 보통: 2, 낮음: 1 };

  const DEFAULT_LISTING_FILTERS = {
    minYear: 0,
    maxMileage: 0,
    accidentFreeOnly: false,
    warrantyOnly: false,
    excludeSevereDamage: true,
    excludeOverBudget: false,
    sortBy: 'price-asc',
  };

  /**
   * 2번 탭 '현장 점검 가이드' 10대 필수 체크리스트
   * - isMajor: true -> 중대하자 항목 (1건 이상 '이상 있음' 시 '구매 보류' 판정)
   * - isMajor: false -> 일반/소모품 항목 (중대하자 없이 '이상 있음' 시 '네고 필요' 판정)
   */
  const INSPECTION_ITEMS = [
    {
      id: 'chk-docs',
      category: '서류',
      isMajor: true,
      title: '성능점검기록부·등록증·보험이력(카히스토리) 일치 여부',
      guide:
        '차대번호(VIN)와 실제 차량 번호가 일치하는지, 성능점검기록부의 사고·교환 이력과 보험이력(전손·침수·도난·영업용)에 누락이나 압류·저당이 없는지 확인하세요.',
      failImpact:
        '서류 불일치·미고지 사고·압류 미해지 의심 시 법적 분쟁 위험이 크므로 계약을 보류해야 합니다.',
    },
    {
      id: 'chk-flood',
      category: '침수',
      isMajor: true,
      title: '침수 흔적 점검 (안전벨트·시트 레일·퓨즈박스·트렁크)',
      guide:
        '안전벨트를 끝까지 당겨 끝부분 흙탕물·곰팡이 자국을 확인하고, 시트 하단 볼트·레일 부식, 퓨즈박스 내부 녹, 트렁크 하단 물고임 흔적을 살펴보세요.',
      failImpact:
        '침수 차량은 배선·ECU 부식이 서서히 진행되어 치명적인 전장 고장과 안전 위험을 유발합니다.',
    },
    {
      id: 'chk-frame',
      category: '외관/골격',
      isMajor: true,
      title: '프레임(골격) 및 주요 부위 용접·판금 흔적',
      guide:
        '보닛과 트렁크를 열어 볼트 풀림 자국, 실리콘 실링 상태, 휠하우스·사이드멤버·A/B/C필러 용접 흔적 및 좌우 단차·색상 차이를 점검하세요.',
      failImpact:
        '주요 골격 손상은 주행 직진성·충돌 안전성 저하와 향후 중고 시세 급락의 직접 원인입니다.',
    },
    {
      id: 'chk-leak',
      category: '누유/누수',
      isMajor: true,
      title: '엔진룸 오일 누유·냉각수 누수 및 오일 상태',
      guide:
        '엔진 헤드·로커암 커버·오일팬 주변에 젖은 기름때가 있는지, 냉각수 보조탱크에 기름이 섞이지 않았는지, 엔진오일 캡 안쪽 슬러지·거품 여부를 확인하세요.',
      failImpact:
        '단순 미세누유를 넘어선 오일 누유나 냉각수 혼입은 수백만 원대 엔진 수리가 필요합니다.',
    },
    {
      id: 'chk-underbody',
      category: '하부',
      isMajor: true,
      title: '하부 부식·언더커버 손상·변속기/등속조인트 누유',
      guide:
        '리프트(또는 하부 확인)로 하체 프레임과 배기관의 심한 부식, 변속기 하부 누유, 등속조인트 부트 찢어짐 및 서스펜션 암 손상 여부를 점검하세요.',
      failImpact:
        '하부 관통 부식이나 변속기 누유는 주행 안전 및 고액 하체 정비 위험이 큽니다.',
    },
    {
      id: 'chk-powertrain',
      category: '파워트레인',
      isMajor: true,
      title: '냉간 시동·아이들링 진동 및 P-R-N-D 변속 충격',
      guide:
        '시동 시 지연이나 금속성 이음(노킹·체인 소음)이 없는지, 정차 상태에서 R↔D 변속을 3회 이상 반복해 강한 충격이나 변속 지연(슬립)이 없는지 확인하세요.',
      failImpact:
        '엔진·미션 이상은 중고차 구매 직후 가장 큰 수리비(100~400만원 이상)가 발생하는 중대하자입니다.',
    },
    {
      id: 'chk-electronics',
      category: '실내/전장',
      isMajor: false,
      title: '계기판 경고등·에어컨/히터·내비·카메라·전동장치',
      guide:
        '시동 후 경고등 정상 소등 여부, 에어컨 냉기/히터 온풍, 열선·통풍시트, 파워윈도우, 선루프, 후방카메라, 스마트키 2개 작동 여부를 모두 확인하세요.',
      failImpact:
        '전장·편의옵션 이상 시 예상 수리비(20~80만원)를 근거로 가격 네고 또는 출고 전 수리를 요청하세요.',
    },
    {
      id: 'chk-tires',
      category: '소모품',
      isMajor: false,
      title: '타이어 마모·제조주차(DOT) 및 브레이크 패드/디스크',
      guide:
        '타이어 4짝의 트레드 잔량·편마모·제조일자(4~5년 경과 여부)와 휠 손상, 브레이크 디스크 단턱 및 패드 잔량을 육안으로 점검하세요.',
      failImpact:
        '소모품 교체 시기가 임박한 경우 타이어·브레이크 교체비(40~100만원) 네고 근거로 활용하세요.',
    },
    {
      id: 'chk-exterior',
      category: '외관/유리',
      isMajor: false,
      title: '외판 스크래치·전면 유리 스톤칩·램프 습기/점등',
      guide:
        '야외 자연광에서 차체 찌그러짐·재도장 흔적, 전면 유리 크랙(스톤칩), 헤드램프/테일램프 내부 습기 및 LED 점등 이상 여부를 확인하세요.',
      failImpact:
        '외관·유리·램프 이상은 판금·도색 또는 교체 견적만큼 가격 협상(네고)을 진행할 수 있습니다.',
    },
    {
      id: 'chk-testdrive',
      category: '시운전',
      isMajor: false,
      title: '주행 직진성·조향 이질감·방지턱 하체 잡소리',
      guide:
        '짧은 시운전 중 핸들 쏠림, 방지턱 통과 시 찌그덕/달그락 하체 소음, 제동 시 핸들 떨림과 실내 트림 잡소리 여부를 확인하세요.',
      failImpact:
        '얼라인먼트·부싱·로어암 점검 비용을 확인한 뒤 가격 네고 또는 정비 조건부 계약을 진행하세요.',
    },
  ];

  /**
   * 3번 탭 '유지관리 & 정비소' 주요 소모품 교환 주기 데이터
   */
  const MAINTENANCE_ITEMS = [
    {
      id: 'maint-engine-oil',
      name: '엔진오일 & 오일필터',
      category: '엔진',
      intervalKm: 10000,
      warningBufferKm: 2000,
      estimatedCost: { min: 7, max: 14 },
      tip: '중고차 출고 직후에는 이전 교환 시점을 알기 어려우므로 기본 예방 교환을 권장합니다.',
    },
    {
      id: 'maint-cabin-filter',
      name: '에어컨 필터 & 와이퍼 블레이드',
      category: '실내/시야',
      intervalKm: 15000,
      warningBufferKm: 3000,
      estimatedCost: { min: 3, max: 6 },
      tip: '실내 냄새 제거와 시야 확보를 위해 인수 직후 셀프 교체해도 가성비가 높습니다.',
    },
    {
      id: 'maint-brake-fluid',
      name: '브레이크 오일',
      category: '제동',
      intervalKm: 40000,
      warningBufferKm: 5000,
      estimatedCost: { min: 5, max: 10 },
      tip: '수분 함량이 높아지면 제동력이 저하되므로 4만 km 또는 2~3년 주기로 교환하세요.',
    },
    {
      id: 'maint-brake-pad',
      name: '브레이크 패드 (전/후륜)',
      category: '제동',
      intervalKm: 40000,
      warningBufferKm: 6000,
      estimatedCost: { min: 12, max: 25 },
      tip: '주행 습관에 따라 마모 편차가 크므로 잔량 3mm 이하이면 즉시 교체해야 합니다.',
    },
    {
      id: 'maint-tire',
      name: '타이어 (4본 기준)',
      category: '하체/주행',
      intervalKm: 50000,
      warningBufferKm: 8000,
      estimatedCost: { min: 40, max: 90 },
      tip: '트레드 마모 한계선(1.6mm)과 제조주차(DOT 5년 경과 여부)를 함께 점검하세요.',
    },
    {
      id: 'maint-battery',
      name: '12V 시동 배터리',
      category: '전장',
      intervalKm: 50000,
      warningBufferKm: 8000,
      estimatedCost: { min: 10, max: 22 },
      tip: '주행거리와 별개로 출고 후 3~4년 경과 시 방전 위험이 커지므로 전압 점검이 필요합니다.',
    },
    {
      id: 'maint-mission-oil',
      name: '미션오일 (자동변속기 오일)',
      category: '구동/변속',
      intervalKm: 60000,
      warningBufferKm: 8000,
      estimatedCost: { min: 15, max: 30 },
      tip: '가혹 조건(도심 정체 주행) 기준 6~8만 km 교환 시 변속 충격 예방에 효과적입니다.',
    },
    {
      id: 'maint-spark-coolant',
      name: '점화플러그 & 냉각수·구동벨트',
      category: '엔진/냉각',
      intervalKm: 80000,
      warningBufferKm: 10000,
      estimatedCost: { min: 18, max: 35 },
      tip: '8~10만 km 구간 대형 소모품으로, 교환 이력이 없으면 예방 정비 시 출력·연비 회복에 좋습니다.',
    },
  ];

  const state = {
    activeTab: 'home',
    recommendStep: 'home',
    budgetMin: 900,
    budgetMax: 5000,
    weights: { ...WEIGHT_PRESETS.balanced },
    selectedModelId: 'all',
    listingFilters: { ...DEFAULT_LISTING_FILTERS },
    inspectionAnswers: {},
    inspectionModelId: null,
    inspectionListingId: null,
    maintenanceMileage: 55000,
    shopRegion: '경기 수원시',
    shopSubRegion: '',
  };

  /* ========================================================================
     순수 계산 로직 (차종 추천 엔진 & 매물 필터·위험 판별)
     ======================================================================== */

  /**
   * 차종의 6가지 가치 점수(0~100)와 사용자 가중치(1~10)의 가중 평균 매칭률(%) 계산
   */
  function calculateMatchRate(model, weights) {
    let weightedSum = 0;
    let weightTotal = 0;

    for (const { key } of SCORE_META) {
      const score = Number(model.scores[key]) || 0;
      const weight = Number(weights[key]) || 1;
      weightedSum += score * weight;
      weightTotal += weight;
    }

    const rawRate = weightTotal > 0 ? weightedSum / weightTotal : 0;
    return {
      rawRate,
      matchRate: Math.round(rawRate * 10) / 10,
    };
  }

  /**
   * 예산 범위 내 차종 필터링 및 매칭률 순 상위 N개 추출
   */
  function getRecommendedModels(models, budgetMin, budgetMax, weights, topN = 3) {
    const eligible = models.filter(
      (model) =>
        model.priceRange.max >= budgetMin && model.priceRange.min <= budgetMax
    );

    const maxWeight = Math.max(...SCORE_META.map(({ key }) => weights[key]));
    const topWeightKeys = SCORE_META.filter(
      ({ key }) => weights[key] === maxWeight
    ).map(({ key }) => key);

    const ranked = eligible
      .map((model) => {
        const { rawRate, matchRate } = calculateMatchRate(model, weights);
        const priorityScoreAvg =
          topWeightKeys.reduce((sum, key) => sum + (model.scores[key] || 0), 0) /
          topWeightKeys.length;
        return {
          model,
          rawRate,
          matchRate,
          priorityScoreAvg,
        };
      })
      .sort((a, b) => {
        if (b.rawRate !== a.rawRate) return b.rawRate - a.rawRate;
        return b.priorityScoreAvg - a.priorityScoreAvg;
      });

    return {
      eligibleCount: eligible.length,
      topModels: ranked.slice(0, topN),
    };
  }

  function hasBatchim(word) {
    const str = String(word || '').trim();
    if (!str) return false;
    const code = str.charCodeAt(str.length - 1);
    if (code < 0xac00 || code > 0xd7a3) return false;
    return (code - 0xac00) % 28 !== 0;
  }

  function withObjectParticle(word) {
    return `${word}${hasBatchim(word) ? '을' : '를'}`;
  }

  function withSubjectParticle(word) {
    return `${word}${hasBatchim(word) ? '이' : '가'}`;
  }

  function getScoreLabel(item) {
    if (typeof window !== 'undefined' && window.SCORE_LABELS && window.SCORE_LABELS[item.key]) {
      return window.SCORE_LABELS[item.key];
    }
    return item.label;
  }

  /**
   * 적용된 가치 중요도와 차종 점수를 바탕으로 실제 조건에 맞는 한 줄 추천 이유 생성
   */
  function buildRecommendationReason(model, weights) {
    const scores = (model && model.scores) || {};
    const weightVals = SCORE_META.map(({ key }) => Number(weights[key]) || 1);
    const maxWeight = Math.max(...weightVals);
    const minWeight = Math.min(...weightVals);
    const isBalanced = maxWeight === minWeight;

    const byModelScore = [...SCORE_META].sort(
      (a, b) => (scores[b.key] || 0) - (scores[a.key] || 0)
    );

    if (isBalanced) {
      const topTwo = byModelScore
        .filter(({ key }) => (scores[key] || 0) >= 82)
        .slice(0, 2);
      const chosen = topTwo.length >= 2 ? topTwo : byModelScore.slice(0, 2);
      const joined = chosen.map((item) => getScoreLabel(item)).join('·');
      return `${withSubjectParticle(joined)} 고르게 우수해 균형 조건에 잘 맞아요`;
    }

    const prioritized = SCORE_META.filter(
      ({ key }) =>
        (Number(weights[key]) || 1) >= Math.max(7, maxWeight - 1) &&
        (Number(weights[key]) || 1) > minWeight
    ).sort((a, b) => {
      const wDiff = (weights[b.key] || 0) - (weights[a.key] || 0);
      if (wDiff !== 0) return wDiff;
      return (scores[b.key] || 0) - (scores[a.key] || 0);
    });

    const strongMatches = prioritized.filter(({ key }) => (scores[key] || 0) >= 80);
    if (strongMatches.length > 0) {
      const picked = strongMatches.slice(0, 2);
      const joined = picked.map((item) => getScoreLabel(item)).join('·');
      return `${withObjectParticle(joined)} 중시한 조건에 잘 맞아요`;
    }

    const mediumMatches = prioritized.filter(({ key }) => (scores[key] || 0) >= 70);
    const bestModelDim = byModelScore[0];
    const bestModelLabel = getScoreLabel(bestModelDim);

    if (mediumMatches.length > 0) {
      const topPriorityLabel = getScoreLabel(mediumMatches[0]);
      if (
        bestModelDim.key !== mediumMatches[0].key &&
        (scores[bestModelDim.key] || 0) >= 80
      ) {
        return `${topPriorityLabel} 조건과 함께 ${withSubjectParticle(bestModelLabel)} 강점인 차종이에요`;
      }
      return `${withObjectParticle(topPriorityLabel)} 고려한 조건에 무난히 어울려요`;
    }

    const topTwoStrong = byModelScore
      .filter(({ key }) => (scores[key] || 0) >= 80)
      .slice(0, 2);
    const fallbackDims = topTwoStrong.length > 0 ? topTwoStrong : [bestModelDim];
    const fallbackJoined = fallbackDims
      .map((item) => getScoreLabel(item))
      .join('·');
    return `설정한 예산 안에서 ${withSubjectParticle(fallbackJoined)} 강점인 차종이에요`;
  }

  /**
   * 매물의 예산 초과 및 침수/프레임 손상 위험 여부 판별
   */
  function evaluateListingRisks(listing, budgetMax) {
    const isFlooded = Boolean(listing.flooded);
    const isFrameDamaged = Boolean(listing.frameDamage);
    const isSevereDamage = isFlooded || isFrameDamaged;
    const isOverBudget = listing.price > budgetMax;
    const overBudgetAmount = isOverBudget ? listing.price - budgetMax : 0;

    return {
      isFlooded,
      isFrameDamaged,
      isSevereDamage,
      isOverBudget,
      overBudgetAmount,
    };
  }

  /**
   * 선택된 차종과 필터/안전 조건에 따라 매물 필터링 및 정렬
   */
  function filterListings(allListings, modelId, filters, budgetMax) {
    const scoped =
      modelId && modelId !== 'all'
        ? allListings.filter((item) => item.modelId === modelId)
        : [...allListings];

    let autoExcludedSevereCount = 0;
    let autoExcludedBudgetCount = 0;

    const filtered = [];
    for (const listing of scoped) {
      const risks = evaluateListingRisks(listing, budgetMax);

      // 기본 조건 필터 적용
      if (filters.minYear > 0 && listing.year < filters.minYear) continue;
      if (filters.maxMileage > 0 && listing.mileage > filters.maxMileage) continue;
      if (filters.accidentFreeOnly && listing.accident !== '무사고') continue;
      if (filters.warrantyOnly && !listing.warranty) continue;

      // 침수/프레임 손상 자동 제외
      if (filters.excludeSevereDamage && risks.isSevereDamage) {
        autoExcludedSevereCount++;
        continue;
      }

      // 예산 초과 자동 제외 (선택 시)
      if (filters.excludeOverBudget && risks.isOverBudget) {
        autoExcludedBudgetCount++;
        continue;
      }

      filtered.push({ listing, risks });
    }

    filtered.sort((a, b) => {
      if (filters.sortBy === 'year-desc') {
        if (b.listing.year !== a.listing.year) {
          return b.listing.year - a.listing.year;
        }
        return a.listing.price - b.listing.price;
      }
      if (filters.sortBy === 'mileage-asc') {
        if (a.listing.mileage !== b.listing.mileage) {
          return a.listing.mileage - b.listing.mileage;
        }
        return a.listing.price - b.listing.price;
      }
      // 기본: 낮은 가격순
      if (a.listing.price !== b.listing.price) {
        return a.listing.price - b.listing.price;
      }
      return a.listing.mileage - b.listing.mileage;
    });

    return {
      scopedCount: scoped.length,
      items: filtered,
      autoExcludedSevereCount,
      autoExcludedBudgetCount,
    };
  }

  /**
   * 현장 점검 체크리스트 결과 판정
   * - 중대하자 1건 이상 '이상 있음' -> '구매 보류'
   * - 중대하자 없이 일반 항목 1건 이상 '이상 있음' -> '네고 필요'
   * - 전체 항목 '정상' -> '구매 추천'
   */
  function evaluateInspection(items, answers) {
    let checkedCount = 0;
    let okCount = 0;
    const majorIssues = [];
    const minorIssues = [];
    let uncheckedMajorCount = 0;

    for (const item of items) {
      const status = answers[item.id] || null;
      if (status === 'ok') {
        checkedCount++;
        okCount++;
      } else if (status === 'issue') {
        checkedCount++;
        if (item.isMajor) majorIssues.push(item);
        else minorIssues.push(item);
      } else if (item.isMajor) {
        uncheckedMajorCount++;
      }
    }

    const totalCount = items.length;
    const issueCount = majorIssues.length + minorIssues.length;

    let verdict = 'pending';
    let label = '점검 대기';
    let summary =
      '현장에서 10개 필수 항목을 확인하며 [정상] 또는 [이상 있음]을 체크해 주세요.';
    let advice =
      '서류·침수·프레임·누유·하부·파워트레인(중대하자 6종)은 계약 전 반드시 우선 점검하세요.';

    if (majorIssues.length > 0) {
      verdict = 'hold';
      label = '구매 보류';
      summary = `중대하자 ${majorIssues.length}건이 확인되었습니다.${
        minorIssues.length > 0 ? ` (일반 점검 이상 ${minorIssues.length}건 포함)` : ''
      }`;
      advice =
        '중대하자(서류·침수·골격·누유·하부·파워트레인)는 안전 문제와 고액 수리비 위험이 매우 높습니다. 계약을 보류하고 다른 매물을 검토하는 것을 강력히 권장합니다.';
    } else if (minorIssues.length > 0) {
      verdict = 'negotiate';
      label = '네고 필요';
      summary = `중대하자는 없으나 일반 점검 항목 ${minorIssues.length}건에서 이상이 확인되었습니다.`;
      advice =
        uncheckedMajorCount > 0
          ? `이상 항목의 예상 수리비를 기준으로 가격 네고 또는 출고 전 수리를 요청하세요. 단, 아직 미점검된 중대하자 항목 ${uncheckedMajorCount}건 확인이 남아 있습니다.`
          : '중대하자 없이 소모품·전장·외관 등 수리 가능한 항목만 이상이 있습니다. 예상 수리비를 근거로 가격 네고 또는 판매자 수리 조건부 계약을 진행하세요.';
    } else if (checkedCount === totalCount && totalCount > 0) {
      verdict = 'recommend';
      label = '구매 추천';
      summary = `필수 점검 ${totalCount}개 항목이 모두 [정상]으로 확인되었습니다.`;
      advice =
        '중대하자 및 특이 이상이 발견되지 않은 양호한 매물입니다. 성능점검기록부 최종 서명과 보증 조건을 확인한 뒤 계약을 진행하셔도 좋습니다.';
    } else if (checkedCount > 0) {
      verdict = 'progress';
      label = '점검 진행 중';
      summary = `현재까지 확인한 ${checkedCount}개 항목이 모두 정상입니다. (${totalCount - checkedCount}건 남음)`;
      advice =
        '남은 항목까지 모두 [정상]으로 확인되면 최종 "구매 추천"으로 판정됩니다.';
    }

    return {
      verdict,
      label,
      summary,
      advice,
      totalCount,
      checkedCount,
      okCount,
      issueCount,
      majorIssues,
      minorIssues,
      uncheckedMajorCount,
    };
  }

  /**
   * 현재 주행거리(km) 기준 소모품별 교환 필요/임박/양호 진단
   */
  function diagnoseMaintenance(mileageKm) {
    const safeMileage = Math.max(0, Math.min(500000, Number(mileageKm) || 0));
    const statusPriority = { due: 0, soon: 1, good: 2 };

    const items = MAINTENANCE_ITEMS.map((item) => {
      const cyclesReached = Math.floor(safeMileage / item.intervalKm);
      const nextMilestoneKm = (cyclesReached + 1) * item.intervalKm;
      const remainingKm = nextMilestoneKm - safeMileage;

      let status = 'good';
      let statusLabel = '양호';
      let statusNote = `교환 주기(${item.intervalKm.toLocaleString('ko-KR')} km)까지 ${remainingKm.toLocaleString('ko-KR')} km 여유`;

      if (cyclesReached >= 1) {
        status = 'due';
        statusLabel = '교환 필요';
        const passedKm = cyclesReached * item.intervalKm;
        statusNote = `${passedKm.toLocaleString('ko-KR')} km 교환 주기 도래 (${cyclesReached}회차) · 이력 미확인 시 교환 권장`;
      } else if (remainingKm <= item.warningBufferKm) {
        status = 'soon';
        statusLabel = '교환 임박';
        statusNote = `첫 교환 주기(${item.intervalKm.toLocaleString('ko-KR')} km)까지 ${remainingKm.toLocaleString('ko-KR')} km 남음`;
      }

      return {
        ...item,
        status,
        statusLabel,
        statusNote,
        cyclesReached,
        nextMilestoneKm,
        remainingKm,
      };
    }).sort((a, b) => {
      if (statusPriority[a.status] !== statusPriority[b.status]) {
        return statusPriority[a.status] - statusPriority[b.status];
      }
      return a.intervalKm - b.intervalKm;
    });

    const dueItems = items.filter((i) => i.status === 'due');
    const soonItems = items.filter((i) => i.status === 'soon');
    const goodItems = items.filter((i) => i.status === 'good');

    const estimatedMinCost = dueItems.reduce(
      (sum, item) => sum + item.estimatedCost.min,
      0
    );
    const estimatedMaxCost = dueItems.reduce(
      (sum, item) => sum + item.estimatedCost.max,
      0
    );

    return {
      mileage: safeMileage,
      items,
      dueCount: dueItems.length,
      soonCount: soonItems.length,
      goodCount: goodItems.length,
      estimatedMinCost,
      estimatedMaxCost,
    };
  }

  /**
   * 선택 지역 기반 네이버 지도 / 카카오맵 '중고차 구매전 점검 정비소' 검색 URL 생성
   */
  function buildMapSearchLinks(region, subRegion = '') {
    const trimmedSub = String(subRegion || '').trim();
    const locationPart = trimmedSub ? `${region} ${trimmedSub}` : region;
    const query = `${locationPart} 중고차 구매전 점검 정비소`;
    const encoded = encodeURIComponent(query);

    return {
      query,
      naverUrl: `https://map.naver.com/p/search/${encoded}`,
      kakaoUrl: `https://map.kakao.com/?q=${encoded}`,
    };
  }

  // 전역 및 Node.js 호환 노출
  if (typeof window !== 'undefined') {
    window.CarPickEngine = {
      calculateMatchRate,
      getRecommendedModels,
      buildRecommendationReason,
      evaluateListingRisks,
      filterListings,
      INSPECTION_ITEMS,
      evaluateInspection,
      MAINTENANCE_ITEMS,
      diagnoseMaintenance,
      buildMapSearchLinks,
    };
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      calculateMatchRate,
      getRecommendedModels,
      buildRecommendationReason,
      evaluateListingRisks,
      filterListings,
      INSPECTION_ITEMS,
      evaluateInspection,
      MAINTENANCE_ITEMS,
      diagnoseMaintenance,
      buildMapSearchLinks,
    };
    return;
  }

  /* ========================================================================
     유틸리티 함수
     ======================================================================== */

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumber(num) {
    return Number(num).toLocaleString('ko-KR');
  }

  function clampBudget(value) {
    const num = Number(value);
    if (Number.isNaN(num)) return BUDGET_LIMIT.min;
    return Math.min(BUDGET_LIMIT.max, Math.max(BUDGET_LIMIT.min, num));
  }

  function getSeverityClass(severity) {
    if (severity === '높음') return 'severity-high';
    if (severity === '보통') return 'severity-medium';
    return 'severity-low';
  }

  function getAccidentBadge(accident) {
    if (accident === '무사고') {
      return '<span class="badge badge-accident-free">무사고</span>';
    }
    if (accident === '단순교환') {
      return '<span class="badge badge-accident-minor">단순교환</span>';
    }
    return '<span class="badge badge-accident-major">사고 이력</span>';
  }

  function getWarrantyBadge(warranty) {
    if (warranty) {
      return '<span class="badge badge-warranty-yes">보증 가능</span>';
    }
    return '<span class="badge badge-warranty-no">보증 없음</span>';
  }

  function getListingsForModel(modelId) {
    const listings = window.CAR_LISTINGS || [];
    return listings.filter((item) => item.modelId === modelId);
  }

  function getTopPriorityKeys(weights) {
    const sorted = [...SCORE_META].sort(
      (a, b) => weights[b.key] - weights[a.key]
    );
    const highest = weights[sorted[0].key];
    const lowest = weights[sorted[sorted.length - 1].key];
    if (highest === lowest) return [];
    return sorted.slice(0, 2).map((item) => item.key);
  }

  /* ========================================================================
     UI 렌더링 및 이벤트 바인딩
     ======================================================================== */

  document.addEventListener('DOMContentLoaded', () => {
    const models = (window.CAR_MODELS || []).map((model) => ({ ...model }));
    const listings = window.CAR_LISTINGS || [];
    const modelMap = new Map(models.map((m) => [m.id, m]));

    const marketPriceStatus = document.getElementById('market-price-status');
    const draft = {
      budgetMin: state.budgetMin,
      budgetMax: state.budgetMax,
      weights: { ...state.weights },
    };
    let detailModelId = null;
    let activeListingDetailId = null;
    const galleryState = { items: [], index: 0 };
    const lightboxState = { items: [], index: 0 };

    const els = {
      tabButtons: document.querySelectorAll('.tab-btn, .pick-nav-button'),
      tabPanelHome: document.getElementById('tab-panel-home'),
      welcome: document.getElementById('pick-welcome'),
      enter: document.getElementById('pick-enter'),
      shell: document.getElementById('pick-shell'),
      homeTitle: document.getElementById('pick-home-title'),
      tabPanelRecommend: document.getElementById('tab-panel-recommend'),
      tabPanelInspection: document.getElementById('tab-panel-inspection'),
      tabPanelMaintenance: document.getElementById('tab-panel-maintenance'),
      tabPanelListings: document.getElementById('tab-panel-listings'),
      inspectionTabBadge: document.getElementById('inspection-tab-badge'),
      listingsTabBadge: document.getElementById('listings-tab-badge'),

      // 1번 탭 요소 (홈 & 추천 결과 & 조건 입력/수정 시트)
      recommendResultsView: document.getElementById('recommend-results-view'),
      startRecommendBtn: document.getElementById('start-recommend-btn'),
      homeToMaintenanceBtn: document.getElementById('home-to-maintenance-btn'),
      homeToInspectionBtn: document.getElementById('home-to-inspection-btn'),
      backToHomeBtn: document.getElementById('back-to-home-btn'),

      budgetReadout: document.getElementById('budget-readout'),
      openFilterBtn: document.getElementById('open-filter-btn'),
      filterSheet: document.getElementById('filter-sheet'),
      filterSheetTitle: document.getElementById('filter-sheet-title'),
      closeFilterBtn: document.getElementById('close-filter-btn'),
      cancelFilterBtn: document.getElementById('cancel-filter-btn'),
      draftBudgetReadout: document.getElementById('draft-budget-readout'),
      budgetMinInput: document.getElementById('budget-min-input'),
      budgetMaxInput: document.getElementById('budget-max-input'),
      budgetMinSlider: document.getElementById('budget-min-slider'),
      budgetMaxSlider: document.getElementById('budget-max-slider'),
      budgetRangeFill: document.getElementById('budget-range-fill'),
      budgetPresetBtns: document.querySelectorAll('[data-budget-preset]'),

      weightSlidersContainer: document.getElementById('weight-sliders'),
      weightPresetBtns: document.querySelectorAll('[data-weight-preset]'),
      resetWeightsBtn: document.getElementById('reset-weights-btn'),
      applyRecommendBtn: document.getElementById('apply-recommend-btn'),

      resultsMeta: document.getElementById('results-meta'),
      prioritySummary: document.getElementById('priority-summary'),
      resultsGrid: document.getElementById('recommendation-results'),

      detailSheet: document.getElementById('detail-sheet'),
      detailSheetTitle: document.getElementById('detail-sheet-title'),
      detailSheetBody: document.getElementById('detail-sheet-body'),
      closeDetailBtn: document.getElementById('close-detail-btn'),
      detailInspectBtn: document.getElementById('detail-inspect-btn'),
      detailListingsBtn: document.getElementById('detail-listings-btn'),

      // 차량(개별 매물) 상세 시트 & 사진 라이트박스
      listingDetailSheet: document.getElementById('listing-detail-sheet'),
      listingDetailEyebrow: document.getElementById('listing-detail-eyebrow'),
      listingDetailTitle: document.getElementById('listing-detail-title'),
      listingDetailBody: document.getElementById('listing-detail-body'),
      listingJumpBtns: document.querySelectorAll('.detail-jump-btn'),
      closeListingDetailBtn: document.getElementById('close-listing-detail-btn'),
      listingDetailCloseFooterBtn: document.getElementById('listing-detail-close-footer-btn'),
      listingDetailInspectBtn: document.getElementById('listing-detail-inspect-btn'),

      photoLightbox: document.getElementById('photo-lightbox'),
      lightboxKindBadge: document.getElementById('lightbox-kind-badge'),
      lightboxCounter: document.getElementById('lightbox-counter'),
      lightboxImg: document.getElementById('lightbox-img'),
      lightboxCaption: document.getElementById('lightbox-caption'),
      lightboxPrevBtn: document.getElementById('lightbox-prev-btn'),
      lightboxNextBtn: document.getElementById('lightbox-next-btn'),
      closeLightboxBtn: document.getElementById('close-lightbox-btn'),

      // 2번 탭(현장 점검 가이드) 요소
      inspectionChecklist: document.getElementById('inspection-checklist'),
      inspectionVerdictCard: document.getElementById('inspection-verdict-card'),
      inspectionModelContext: document.getElementById('inspection-model-context'),
      inspectionMarkAllOkBtn: document.getElementById('inspection-mark-all-ok-btn'),
      inspectionResetBtn: document.getElementById('inspection-reset-btn'),

      // 3번 탭(유지관리 & 정비소) 요소
      maintenanceMileageInput: document.getElementById('maintenance-mileage-input'),
      diagnoseMileageBtn: document.getElementById('diagnose-mileage-btn'),
      mileagePresetBtns: document.querySelectorAll('[data-mileage-preset]'),
      maintenanceSummaryKpis: document.getElementById('maintenance-summary-kpis'),
      maintenanceResultsMeta: document.getElementById('maintenance-results-meta'),
      maintenanceResultsGrid: document.getElementById('maintenance-results-grid'),
      shopRegionSelect: document.getElementById('shop-region-select'),
      shopSubregionInput: document.getElementById('shop-subregion-input'),
      shopQueryPreview: document.getElementById('shop-query-preview'),
      naverMapSearchBtn: document.getElementById('naver-map-search-btn'),
      kakaoMapSearchBtn: document.getElementById('kakao-map-search-btn'),

      // 예시 매물 보기 요소
      backToRecommendBtn: document.getElementById('back-to-recommend-btn'),
      listingsHeading: document.getElementById('listings-heading'),
      listingsSubheading: document.getElementById('listings-subheading'),
      listingsBudgetPill: document.getElementById('listings-budget-pill'),
      selectedModelOverview: document.getElementById('selected-model-overview'),
      filterModelSelect: document.getElementById('filter-model-select'),
      filterMinYear: document.getElementById('filter-min-year'),
      filterMaxMileage: document.getElementById('filter-max-mileage'),
      filterSortBy: document.getElementById('filter-sort-by'),
      filterAccidentFree: document.getElementById('filter-accident-free'),
      filterWarrantyOnly: document.getElementById('filter-warranty-only'),
      filterExcludeSevere: document.getElementById('filter-exclude-severe'),
      filterExcludeOverBudget: document.getElementById('filter-exclude-over-budget'),
      resetListingFiltersBtn: document.getElementById('reset-listing-filters-btn'),
      listingsCountMeta: document.getElementById('listings-count-meta'),
      listingsSafetyBanner: document.getElementById('listings-safety-banner'),
      listingsGrid: document.getElementById('listings-grid'),
    };

    /* 1. 6가지 가치 슬라이더 & 차종 선택 드롭다운 초기 생성 */
    function renderWeightSliders() {
      const labels = window.SCORE_LABELS || {};
      els.weightSlidersContainer.innerHTML = SCORE_META.map(
        ({ key, label, hint }) => {
          const displayLabel = labels[key] || label;
          const val = draft.weights[key];
          return `
            <div class="weight-row">
              <div class="weight-row-top">
                <div class="weight-label-wrap">
                  <label class="weight-label" for="slider-${key}">${escapeHtml(displayLabel)}</label>
                  <span class="weight-hint">${escapeHtml(hint)}</span>
                </div>
                <span class="weight-value" id="value-${key}">${val}점</span>
              </div>
              <input
                type="range"
                class="weight-slider"
                id="slider-${key}"
                data-weight-key="${key}"
                min="1"
                max="10"
                step="1"
                value="${val}"
                aria-label="${escapeHtml(displayLabel)} 중요도 (1~10점)"
              />
            </div>
          `;
        }
      ).join('');

      updateAllWeightSliderTracks();
    }

    function populateModelSelect() {
      const optionsHtml = [
        `<option value="all">전체 차종 (${listings.length}건)</option>`,
        ...models.map((m) => {
          const count = getListingsForModel(m.id).length;
          return `<option value="${escapeHtml(m.id)}">${escapeHtml(m.brand)} ${escapeHtml(m.name)} (${count}건)</option>`;
        }),
      ].join('');
      els.filterModelSelect.innerHTML = optionsHtml;
      els.filterModelSelect.value = state.selectedModelId;
    }

    function updateSliderTrack(inputEl) {
      const min = Number(inputEl.min);
      const max = Number(inputEl.max);
      const val = Number(inputEl.value);
      const pct = ((val - min) / (max - min)) * 100;
      inputEl.style.background = `linear-gradient(90deg, var(--color-primary) ${pct}%, var(--color-border) ${pct}%)`;
    }

    function updateAllWeightSliderTracks() {
      els.weightSlidersContainer
        .querySelectorAll('.weight-slider')
        .forEach((slider) => updateSliderTrack(slider));
    }

    /* 2. 예산 & 조건 수정 시트 UI 동기화 */
    function syncCommittedBudgetUI() {
      const budgetText = `${formatNumber(state.budgetMin)} ~ ${formatNumber(state.budgetMax)}만원`;
      els.budgetReadout.textContent = `예산 ${budgetText}`;
      els.listingsBudgetPill.textContent = `설정 예산 ${budgetText}`;
    }

    function syncDraftBudgetUI() {
      els.budgetMinInput.value = draft.budgetMin;
      els.budgetMaxInput.value = draft.budgetMax;
      els.budgetMinSlider.value = draft.budgetMin;
      els.budgetMaxSlider.value = draft.budgetMax;
      const budgetText = `${formatNumber(draft.budgetMin)} ~ ${formatNumber(draft.budgetMax)}만원`;
      if (els.draftBudgetReadout) {
        els.draftBudgetReadout.textContent = budgetText;
      }

      const span = BUDGET_LIMIT.max - BUDGET_LIMIT.min;
      const leftPct = ((draft.budgetMin - BUDGET_LIMIT.min) / span) * 100;
      const rightPct = ((BUDGET_LIMIT.max - draft.budgetMax) / span) * 100;
      els.budgetRangeFill.style.left = `${leftPct}%`;
      els.budgetRangeFill.style.right = `${rightPct}%`;
      els.budgetMinSlider.style.zIndex =
        draft.budgetMin >= BUDGET_LIMIT.max - BUDGET_LIMIT.step ? '4' : '2';
      els.budgetMaxSlider.style.zIndex = '3';

      els.budgetPresetBtns.forEach((btn) => {
        const [pMin, pMax] = btn.dataset.budgetPreset.split(',').map(Number);
        btn.classList.toggle(
          'is-active',
          draft.budgetMin === pMin && draft.budgetMax === pMax
        );
      });
    }

    function syncWeightPresetButtons() {
      els.weightPresetBtns.forEach((btn) => {
        const preset = WEIGHT_PRESETS[btn.dataset.weightPreset];
        const isMatch =
          preset &&
          SCORE_META.every(({ key }) => draft.weights[key] === preset[key]);
        btn.classList.toggle('is-active', Boolean(isMatch));
      });
    }

    function updateBodySheetLock() {
      const anyOpen =
        !els.filterSheet.hidden ||
        !els.detailSheet.hidden ||
        !els.listingDetailSheet.hidden ||
        !els.photoLightbox.hidden;
      document.body.classList.toggle('has-sheet-open', anyOpen);
    }

    function syncRecommendStepView() {
      els.recommendResultsView.hidden = state.recommendStep !== 'results';
    }

    function openFilterSheet(mode = 'edit') {
      draft.budgetMin = state.budgetMin;
      draft.budgetMax = state.budgetMax;
      draft.weights = { ...state.weights };
      if (mode === 'start') {
        els.filterSheetTitle.textContent = '내 조건 입력';
        els.applyRecommendBtn.textContent = '추천 결과 보기';
      } else {
        els.filterSheetTitle.textContent = '조건 수정';
        els.applyRecommendBtn.textContent = '적용';
      }
      renderWeightSliders();
      syncDraftBudgetUI();
      syncWeightPresetButtons();
      els.filterSheet.hidden = false;
      updateBodySheetLock();
      els.closeFilterBtn.focus();
    }

    function closeFilterSheet() {
      els.filterSheet.hidden = true;
      updateBodySheetLock();
    }

    function syncListingFilterInputs() {
      const f = state.listingFilters;
      els.filterModelSelect.value = state.selectedModelId;
      els.filterMinYear.value = String(f.minYear);
      els.filterMaxMileage.value = String(f.maxMileage);
      els.filterSortBy.value = f.sortBy;
      els.filterAccidentFree.checked = f.accidentFreeOnly;
      els.filterWarrantyOnly.checked = f.warrantyOnly;
      els.filterExcludeSevere.checked = f.excludeSevereDamage;
      els.filterExcludeOverBudget.checked = f.excludeOverBudget;
    }

    function describePrice(model) {
      const { min, max } = model.priceRange;
      const range = `${formatNumber(min)}~${formatNumber(max)}만원`;
      if (!model.marketPrice) return `예시 가격 ${range}`;
      const { source, asOf } = model.marketPrice;
      return `참고 시세 ${range} · ${source} · ${asOf}`;
    }

    function renderPriceBlockHtml(model) {
      const { min, max } = model.priceRange;
      const range = `${formatNumber(min)}~${formatNumber(max)}만원`;
      if (model.marketPrice) {
        const { source, asOf } = model.marketPrice;
        return `
          <div class="model-price-row">
            <span class="price-kind is-market">참고 시세</span>
            <span class="model-price-value">${range}</span>
            <span class="model-price-source">${escapeHtml(source)} · ${escapeHtml(asOf)}</span>
          </div>
        `;
      }
      return `
        <div class="model-price-row">
          <span class="price-kind is-example">예시 가격</span>
          <span class="model-price-value">${range}</span>
        </div>
      `;
    }

    function renderModelMediaHtml(model) {
      const imageSrc = typeof model.image === 'string' ? model.image.trim() : '';
      if (!imageSrc) return '';
      return `
        <div class="model-media">
          <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(model.brand)} ${escapeHtml(model.name)} 대표 사진" loading="lazy" />
          <span class="media-kind-badge">차종 대표 사진</span>
        </div>
      `;
    }

    function getListingGalleryItems(listing, model) {
      const modelTitle = model ? `${model.brand} ${model.name}` : listing.modelId;
      const listingImgs = Array.isArray(listing.images)
        ? listing.images.filter((src) => typeof src === 'string' && src.trim().length > 0)
        : [];
      if (listingImgs.length > 0) {
        return {
          kind: 'listing',
          badgeLabel: '개별 매물 사진',
          items: listingImgs.map((src, idx) => ({
            src: src.trim(),
            kindLabel: '개별 매물 사진',
            caption: `${modelTitle} ${listing.trim || ''} (${idx + 1}/${listingImgs.length})`.trim(),
          })),
        };
      }
      const repSrc = model && typeof model.image === 'string' ? model.image.trim() : '';
      if (repSrc) {
        return {
          kind: 'model',
          badgeLabel: '차종 대표 사진 · 개별 매물 사진 미제공',
          items: [
            {
              src: repSrc,
              kindLabel: '차종 대표 사진',
              caption: `${modelTitle} 대표 사진 (개별 매물 사진 미제공)`,
            },
          ],
        };
      }
      return {
        kind: 'none',
        badgeLabel: '미제공',
        items: [],
      };
    }

    function renderLightboxFrame() {
      const { items, index } = lightboxState;
      if (!items.length) return;
      const current = items[index] || items[0];
      els.lightboxImg.src = current.src;
      els.lightboxImg.alt = current.caption || '차량 사진 확대 보기';
      els.lightboxKindBadge.textContent = current.kindLabel || '차량 사진';
      els.lightboxCounter.textContent = `${index + 1} / ${items.length}`;
      els.lightboxCaption.textContent = current.caption || '';
      const hasMultiple = items.length > 1;
      els.lightboxPrevBtn.hidden = !hasMultiple;
      els.lightboxNextBtn.hidden = !hasMultiple;
    }

    function openLightbox(items, startIndex = 0) {
      if (!Array.isArray(items) || items.length === 0) return;
      lightboxState.items = items;
      lightboxState.index = Math.max(0, Math.min(items.length - 1, startIndex));
      renderLightboxFrame();
      els.photoLightbox.hidden = false;
      updateBodySheetLock();
      els.closeLightboxBtn.focus();
    }

    function closeLightbox() {
      els.photoLightbox.hidden = true;
      els.lightboxImg.src = '';
      lightboxState.items = [];
      lightboxState.index = 0;
      updateBodySheetLock();
    }

    function renderGalleryHtml() {
      const { items, index } = galleryState;
      if (!items.length) {
        return `
          <div class="detail-empty-media">
            <div class="detail-empty-media-row">
              <span class="status-tag is-missing">개별 매물 사진 · 미제공</span>
              <span class="status-tag is-missing">차종 대표 사진 · 미제공</span>
            </div>
            <p class="detail-empty-media-note">실제 매물 사진 파일이 등록되면 좌우 넘기기 및 확대 보기를 지원합니다.</p>
          </div>
        `;
      }
      const current = items[index] || items[0];
      const hasMultiple = items.length > 1;
      const dotsHtml = hasMultiple
        ? `
          <div class="gallery-dots" role="tablist" aria-label="사진 순서 선택">
            ${items
              .map(
                (_, i) =>
                  `<button type="button" class="gallery-dot ${i === index ? 'is-active' : ''}" data-action="gallery-dot" data-index="${i}" aria-label="${i + 1}번째 사진"></button>`
              )
              .join('')}
          </div>
        `
        : '';

      return `
        <div class="gallery-stage">
          <button type="button" class="gallery-image-trigger" data-action="gallery-zoom" aria-label="사진 확대 보기">
            <img src="${escapeHtml(current.src)}" alt="${escapeHtml(current.caption)}" />
          </button>
          <span class="media-kind-badge">${escapeHtml(current.kindLabel)}</span>
          <button type="button" class="gallery-zoom-btn" data-action="gallery-zoom">확대</button>
          ${
            hasMultiple
              ? `
                <button type="button" class="gallery-nav-btn is-prev" data-action="gallery-prev" aria-label="이전 사진">&lsaquo;</button>
                <button type="button" class="gallery-nav-btn is-next" data-action="gallery-next" aria-label="다음 사진">&rsaquo;</button>
                <span class="gallery-counter">${index + 1} / ${items.length}</span>
              `
              : ''
          }
        </div>
        ${dotsHtml}
      `;
    }

    function openListingDetailSheet(listingId) {
      const listing = listings.find((item) => item.id === listingId);
      if (!listing) return;
      activeListingDetailId = listingId;

      const model = modelMap.get(listing.modelId);
      const modelTitle = model ? `${model.brand} ${model.name}` : listing.modelId;
      const risks = evaluateListingRisks(listing, state.budgetMax);
      const gallery = getListingGalleryItems(listing, model);
      galleryState.items = gallery.items;
      galleryState.index = 0;

      const budgetText = risks.isOverBudget
        ? `설정 최대 예산보다 +${formatNumber(risks.overBudgetAmount)}만원 초과`
        : listing.price < state.budgetMin
          ? '설정 최소 예산 이하 가성비'
          : '설정한 예산 범위 내';

      const sortedIssues = model
        ? [...(model.chronicIssues || [])].sort(
            (a, b) =>
              (SEVERITY_ORDER[b.severity] || 0) -
              (SEVERITY_ORDER[a.severity] || 0)
          )
        : [];

      const issuesHtml = sortedIssues
        .map(
          (issue) => `
            <li class="issue-item">
              <div class="issue-head">
                <span class="severity-badge ${getSeverityClass(issue.severity)}">${escapeHtml(issue.severity)}</span>
                <span class="issue-name">${escapeHtml(issue.name)}</span>
              </div>
              <p class="issue-cost">예상 비용: ${escapeHtml(issue.estimatedCost)}</p>
              <p class="issue-desc">${escapeHtml(issue.description)}</p>
            </li>
          `
        )
        .join('');

      const damageWarningHtml = risks.isSevereDamage
        ? `
          <div class="listing-warning-note is-danger">
            <strong>중대 손상 주의:</strong> ${escapeHtml(listing.damageDetail || '침수 또는 주요 골격(프레임) 손상 이력이 있습니다.')}
          </div>
        `
        : '';

      const insuranceText = listing.insuranceHistory
        ? escapeHtml(listing.insuranceHistory)
        : '<span class="status-tag is-missing">미확인</span>';

      const inspectionRecordText = listing.inspectionRecord
        ? escapeHtml(listing.inspectionRecord)
        : '<span class="status-tag is-missing">미제공</span>';

      els.listingDetailEyebrow.textContent = `예시 매물 · ${listing.platform} · ${listing.id}`;
      els.listingDetailTitle.textContent = `${modelTitle} ${listing.trim || ''}`.trim();

      els.listingDetailBody.innerHTML = `
        <!-- 1. 사진 갤러리 -->
        <section class="listing-detail-section" id="detail-sec-gallery">
          <div class="detail-sec-head">
            <h3 class="detail-sec-title">사진 갤러리</h3>
            <span class="detail-sec-badge">${escapeHtml(gallery.badgeLabel)}</span>
          </div>
          <div id="listing-gallery-wrap">
            ${renderGalleryHtml()}
          </div>
        </section>

        <!-- 2. 가격 · 연식 · 주행거리 -->
        <section class="listing-detail-section" id="detail-sec-price">
          <div class="detail-sec-head">
            <h3 class="detail-sec-title">가격 · 연식 · 주행거리</h3>
            <span class="price-kind is-example">예시 매물</span>
          </div>
          <div class="listing-detail-price-wrap">
            <strong class="listing-detail-price">${formatNumber(listing.price)}<span>만원</span></strong>
            <span class="listing-budget-note ${risks.isOverBudget ? 'is-over' : ''}">${budgetText}</span>
          </div>
          <div class="listing-metrics">
            <div class="metric-cell">
              <span class="metric-label">연식</span>
              <span class="metric-value">${listing.year}년식</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">주행거리</span>
              <span class="metric-value">${formatNumber(listing.mileage)} km</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">예시 출처</span>
              <span class="metric-value">${escapeHtml(listing.platform)}</span>
            </div>
          </div>
        </section>

        <!-- 3. 트림 · 색상 · 지역 -->
        <section class="listing-detail-section" id="detail-sec-spec">
          <div class="detail-sec-head">
            <h3 class="detail-sec-title">트림 · 색상 · 지역</h3>
          </div>
          <dl class="detail-kv-list">
            <div class="detail-kv-row">
              <dt>차종</dt>
              <dd>${escapeHtml(modelTitle)}</dd>
            </div>
            ${
              model
                ? `
                  <div class="detail-kv-row">
                    <dt>세대 · 엔진</dt>
                    <dd>${escapeHtml(model.generation)} · ${escapeHtml(model.engine)}</dd>
                  </div>
                `
                : ''
            }
            <div class="detail-kv-row">
              <dt>트림</dt>
              <dd>${escapeHtml(listing.trim || '미제공')}</dd>
            </div>
            <div class="detail-kv-row">
              <dt>색상</dt>
              <dd>${escapeHtml(listing.color || '미제공')}</dd>
            </div>
            <div class="detail-kv-row">
              <dt>지역</dt>
              <dd>${escapeHtml(listing.region || '미제공')}</dd>
            </div>
          </dl>
        </section>

        <!-- 4. 사고 · 침수 · 골격 · 보증 정보 -->
        <section class="listing-detail-section" id="detail-sec-history">
          <div class="detail-sec-head">
            <h3 class="detail-sec-title">사고 · 침수 · 골격 · 보증 정보</h3>
          </div>
          ${damageWarningHtml}
          <dl class="detail-kv-list">
            <div class="detail-kv-row">
              <dt>사고 이력</dt>
              <dd>${getAccidentBadge(listing.accident)}</dd>
            </div>
            <div class="detail-kv-row">
              <dt>침수 이력</dt>
              <dd>${risks.isFlooded ? '<span class="badge badge-warn-severe">침수 이력 있음</span>' : '없음 (예시 데이터 기준)'}</dd>
            </div>
            <div class="detail-kv-row">
              <dt>골격(프레임) 손상</dt>
              <dd>${risks.isFrameDamaged ? '<span class="badge badge-warn-severe">손상 이력 있음</span>' : '없음 (예시 데이터 기준)'}</dd>
            </div>
            <div class="detail-kv-row">
              <dt>보증 유무</dt>
              <dd>${getWarrantyBadge(listing.warranty)}</dd>
            </div>
            <div class="detail-kv-row">
              <dt>보험이력 (카히스토리)</dt>
              <dd class="detail-kv-action">
                ${insuranceText}
                <a href="https://www.carhistory.or.kr/" target="_blank" rel="noopener noreferrer" class="car365-inline-link">직접 조회 &#8599;</a>
              </dd>
            </div>
          </dl>
        </section>

        <!-- 5. 시세 · 점검기록부 -->
        <section class="listing-detail-section" id="detail-sec-market">
          <div class="detail-sec-head">
            <h3 class="detail-sec-title">시세 · 점검기록부</h3>
          </div>
          ${model ? renderPriceBlockHtml(model) : '<p class="results-meta">시세 정보 미제공</p>'}
          <dl class="detail-kv-list" style="margin-top: 10px;">
            <div class="detail-kv-row">
              <dt>공식 시세 조회</dt>
              <dd>
                <a href="https://www.car365.go.kr/ccpt/schdcar/mkprc/schdMkprcView.do" target="_blank" rel="noopener noreferrer" class="car365-inline-link">
                  자동차365에서 시세 확인 &#8599;
                </a>
              </dd>
            </div>
            <div class="detail-kv-row">
              <dt>성능·상태점검기록부</dt>
              <dd>${inspectionRecordText}</dd>
            </div>
          </dl>
          <p class="detail-record-note">점검기록부와 보험이력은 예시 데이터에 포함되지 않아 현장 방문 또는 공식 사이트에서 직접 확인이 필요합니다.</p>

          ${
            sortedIssues.length > 0
              ? `
                <details class="detail-accordion" style="margin-top: 12px;">
                  <summary class="detail-accordion-summary">
                    <span>${escapeHtml(modelTitle)} 대표 고질병 요약</span>
                    <span class="detail-accordion-meta">${sortedIssues.length}건 펼쳐보기</span>
                  </summary>
                  <div class="detail-accordion-body">
                    <ul class="issues-list">${issuesHtml}</ul>
                  </div>
                </details>
              `
              : ''
          }
        </section>
      `;

      els.listingJumpBtns.forEach((btn, idx) => {
        btn.classList.toggle('is-active', idx === 0);
      });
      els.listingDetailSheet.hidden = false;
      els.listingDetailBody.scrollTop = 0;
      updateBodySheetLock();
      els.closeListingDetailBtn.focus();
    }

    function closeListingDetailSheet() {
      els.listingDetailSheet.hidden = true;
      activeListingDetailId = null;
      updateBodySheetLock();
    }

    function openDetailSheet(modelId) {
      const model = modelMap.get(modelId);
      if (!model) return;
      detailModelId = modelId;

      const labels = window.SCORE_LABELS || {};
      const priorityKeys = getTopPriorityKeys(state.weights);
      const { matchRate } = calculateMatchRate(model, state.weights);
      const reason = buildRecommendationReason(model, state.weights);
      const modelListings = getListingsForModel(model.id);

      const sortedIssues = [...(model.chronicIssues || [])].sort(
        (a, b) =>
          (SEVERITY_ORDER[b.severity] || 0) -
          (SEVERITY_ORDER[a.severity] || 0)
      );

      const scoreItemsHtml = SCORE_META.map(({ key, label }) => {
        const scoreVal = model.scores[key];
        const isPriority = priorityKeys.includes(key);
        return `
          <div class="score-item ${isPriority ? 'is-priority' : ''}">
            <div class="score-item-top">
              <span class="score-item-label">${escapeHtml(labels[key] || label)}</span>
              <span class="score-item-num">${scoreVal}점</span>
            </div>
            <div class="score-bar-track">
              <div class="score-bar-fill" style="width: ${scoreVal}%"></div>
            </div>
          </div>
        `;
      }).join('');

      const issuesHtml = sortedIssues
        .map(
          (issue) => `
            <li class="issue-item">
              <div class="issue-head">
                <span class="severity-badge ${getSeverityClass(issue.severity)}">${escapeHtml(issue.severity)}</span>
                <span class="issue-name">${escapeHtml(issue.name)}</span>
              </div>
              <p class="issue-cost">예상 비용: ${escapeHtml(issue.estimatedCost)}</p>
              <p class="issue-desc">${escapeHtml(issue.description)}</p>
            </li>
          `
        )
        .join('');

      els.detailSheetTitle.textContent = `${model.brand} ${model.name}`;
      els.detailSheetBody.innerHTML = `
        ${renderModelMediaHtml(model)}
        <div class="detail-overview">
          <div class="detail-title-row">
            <div>
              <h3 class="detail-model-name">${escapeHtml(model.brand)} ${escapeHtml(model.name)}</h3>
              <p class="detail-subspec">${escapeHtml(model.segment)} · ${escapeHtml(model.fuelType)} · ${escapeHtml(model.generation)}</p>
              <p class="detail-engine">${escapeHtml(model.engine)}</p>
            </div>
            <div class="detail-match-pill" aria-label="가치 매칭률 ${matchRate.toFixed(1)}퍼센트">
              <span>조건 적합도</span>
              <strong>${matchRate.toFixed(1)}%</strong>
            </div>
          </div>

          ${renderPriceBlockHtml(model)}
          <p class="detail-reason">${escapeHtml(reason)}</p>
          <p class="detail-summary">${escapeHtml(model.summary)}</p>
        </div>

        <details class="detail-accordion" open>
          <summary class="detail-accordion-summary">
            <span>가치 점수 6개 항목</span>
            <span class="detail-accordion-meta">100점 기준</span>
          </summary>
          <div class="detail-accordion-body">
            <div class="score-grid" aria-label="6가지 가치 점수">
              ${scoreItemsHtml}
            </div>
          </div>
        </details>

        <details class="detail-accordion">
          <summary class="detail-accordion-summary">
            <span>대표 고질병 및 점검 포인트</span>
            <span class="detail-accordion-meta">${sortedIssues.length}건 펼쳐보기</span>
          </summary>
          <div class="detail-accordion-body">
            <ul class="issues-list">
              ${issuesHtml}
            </ul>
          </div>
        </details>
      `;

      els.detailListingsBtn.textContent = `예시 매물 보기 (${modelListings.length}건)`;
      els.detailSheet.hidden = false;
      updateBodySheetLock();
      els.closeDetailBtn.focus();
    }

    function closeDetailSheet() {
      els.detailSheet.hidden = true;
      detailModelId = null;
      updateBodySheetLock();
    }

    async function refreshMarketPrices() {
      try {
        const prices = await window.CarPickMarketPrices.load(modelMap.keys());
        for (const [modelId, price] of prices) {
          const model = modelMap.get(modelId);
          model.priceRange = { min: price.min, max: price.max };
          model.marketPrice = price;
        }
        marketPriceStatus.textContent = prices.size
          ? prices.size < models.length
            ? `시세 반영 ${prices.size}/${models.length}종 · 나머지 예시 가격`
            : `시세 반영 ${prices.size}/${models.length}종`
          : '예시 가격 기준';
      } catch {
        marketPriceStatus.textContent = '예시 가격 기준';
      }
      renderRecommendations();
      if (detailModelId && !els.detailSheet.hidden) {
        openDetailSheet(detailModelId);
      }
      renderListingsView();
    }

    /* 3. 1번 탭: 맞춤 추천 차종 카드 렌더링 */
    function renderRecommendations(withPulse = false) {
      const { eligibleCount, topModels } = getRecommendedModels(
        models,
        state.budgetMin,
        state.budgetMax,
        state.weights,
        3
      );

      const priorityKeys = getTopPriorityKeys(state.weights);
      const labels = window.SCORE_LABELS || {};

      if (priorityKeys.length > 0) {
        const joinedPriority = priorityKeys
          .map((key) => labels[key] || key)
          .join('·');
        els.prioritySummary.textContent = `${joinedPriority} 우선`;
      } else {
        els.prioritySummary.textContent = '균형 기준';
      }

      if (topModels.length === 0) {
        els.resultsMeta.textContent = '조건에 맞는 차종이 없습니다';
        els.resultsGrid.innerHTML = `
          <div class="empty-state">
            <h4>설정한 예산 범위에 해당하는 차종이 없습니다</h4>
            <p>예산 범위를 조정하면 추천 차종을 바로 확인할 수 있습니다.</p>
            <div class="empty-state-actions">
              <button type="button" class="primary-cta" id="open-filter-empty-btn">조건 수정</button>
              <button type="button" class="secondary-btn" id="reset-budget-empty-btn">전체 예산(900~5,000만원)</button>
            </div>
          </div>
        `;
        return;
      }

      els.resultsMeta.textContent = `예산 내 ${eligibleCount}종 중 추천 ${topModels.length}종`;

      els.resultsGrid.innerHTML = topModels
        .map(({ model }) => {
          const modelListings = getListingsForModel(model.id);
          const reason = buildRecommendationReason(model, state.weights);

          return `
            <article
              class="model-card is-clickable"
              role="button"
              tabindex="0"
              data-action="open-model-listings"
              data-model-id="${escapeHtml(model.id)}"
              aria-label="${escapeHtml(model.brand)} ${escapeHtml(model.name)} 차종 정보 및 예시 매물 ${modelListings.length}건 보기"
            >
              ${renderModelMediaHtml(model)}

              <div class="model-card-body">
                <div class="model-card-head">
                  <h3 class="model-name">
                    <span class="brand-prefix">${escapeHtml(model.brand)}</span>${escapeHtml(model.name)}
                  </h3>
                  ${renderPriceBlockHtml(model)}
                  <p class="model-subspec">${escapeHtml(model.segment)} · ${escapeHtml(model.fuelType)} · ${escapeHtml(model.generation)}</p>
                </div>

                <p class="model-reason-line">${escapeHtml(reason)}</p>

                <div class="card-footer card-footer-single">
                  <span class="listing-count-hint">예시 매물 ${modelListings.length}건</span>
                  <span class="card-cta-link">차종 정보 · 매물 보기 <span aria-hidden="true">&rarr;</span></span>
                </div>
              </div>
            </article>
          `;
        })
        .join('');

      if (withPulse) {
        els.resultsGrid.classList.remove('is-highlighted');
        void els.resultsGrid.offsetWidth;
        els.resultsGrid.classList.add('is-highlighted');
      }
    }

    function renderSelectedModelOverview(selectedModel) {
      if (!selectedModel) {
        els.selectedModelOverview.hidden = true;
        els.selectedModelOverview.innerHTML = '';
        return;
      }

      const labels = window.SCORE_LABELS || {};
      const priorityKeys = getTopPriorityKeys(state.weights);
      const { matchRate } = calculateMatchRate(selectedModel, state.weights);
      const reason = buildRecommendationReason(selectedModel, state.weights);
      const sortedIssues = [...(selectedModel.chronicIssues || [])].sort(
        (a, b) =>
          (SEVERITY_ORDER[b.severity] || 0) -
          (SEVERITY_ORDER[a.severity] || 0)
      );

      const scoreItemsHtml = SCORE_META.map(({ key, label }) => {
        const scoreVal = selectedModel.scores[key];
        const isPriority = priorityKeys.includes(key);
        return `
          <div class="score-item ${isPriority ? 'is-priority' : ''}">
            <div class="score-item-top">
              <span class="score-item-label">${escapeHtml(labels[key] || label)}</span>
              <span class="score-item-num">${scoreVal}점</span>
            </div>
            <div class="score-bar-track">
              <div class="score-bar-fill" style="width: ${scoreVal}%"></div>
            </div>
          </div>
        `;
      }).join('');

      const issuesHtml = sortedIssues
        .map(
          (issue) => `
            <li class="issue-item">
              <div class="issue-head">
                <span class="severity-badge ${getSeverityClass(issue.severity)}">${escapeHtml(issue.severity)}</span>
                <span class="issue-name">${escapeHtml(issue.name)}</span>
              </div>
              <p class="issue-cost">예상 비용: ${escapeHtml(issue.estimatedCost)}</p>
              <p class="issue-desc">${escapeHtml(issue.description)}</p>
            </li>
          `
        )
        .join('');

      const repImage = typeof selectedModel.image === 'string' ? selectedModel.image.trim() : '';
      const mediaHtml = repImage
        ? `
          <div class="model-media is-zoomable" data-action="zoom-selected-model-photo" role="button" tabindex="0" aria-label="차종 대표 사진 확대 보기">
            <img src="${escapeHtml(repImage)}" alt="${escapeHtml(selectedModel.brand)} ${escapeHtml(selectedModel.name)} 대표 사진" loading="lazy" />
            <span class="media-kind-badge">차종 대표 사진 · 터치해 확대</span>
          </div>
        `
        : '<div class="overview-media-missing"><span class="status-tag is-missing">차종 대표 사진 · 미제공</span></div>';

      els.selectedModelOverview.innerHTML = `
        ${mediaHtml}
        <div class="selected-model-overview-body">
          <div class="detail-title-row">
            <div>
              <h3 class="detail-model-name">${escapeHtml(selectedModel.brand)} ${escapeHtml(selectedModel.name)}</h3>
              <p class="detail-subspec">${escapeHtml(selectedModel.segment)} · ${escapeHtml(selectedModel.fuelType)} · ${escapeHtml(selectedModel.generation)}</p>
              <p class="detail-engine">${escapeHtml(selectedModel.engine)}</p>
            </div>
            <div class="detail-match-pill" aria-label="조건 적합도 ${matchRate.toFixed(1)}퍼센트">
              <span>조건 적합도</span>
              <strong>${matchRate.toFixed(1)}%</strong>
            </div>
          </div>

          ${renderPriceBlockHtml(selectedModel)}
          <p class="model-reason-line">${escapeHtml(reason)}</p>
          <p class="detail-summary">${escapeHtml(selectedModel.summary)}</p>

          <details class="detail-accordion">
            <summary class="detail-accordion-summary">
              <span>가치 점수 6개 항목 · 대표 고질병 보기</span>
              <span class="detail-accordion-meta">고질병 ${sortedIssues.length}건</span>
            </summary>
            <div class="detail-accordion-body">
              <div class="score-grid" aria-label="6가지 가치 점수" style="margin-bottom: 14px;">
                ${scoreItemsHtml}
              </div>
              <ul class="issues-list">${issuesHtml}</ul>
            </div>
          </details>
        </div>
      `;
      els.selectedModelOverview.hidden = false;
    }

    /* 4. 2번 탭: 예시 매물 보기 렌더링 */
    function renderListingsView() {
      const selectedModel =
        state.selectedModelId !== 'all'
          ? modelMap.get(state.selectedModelId)
          : null;

      if (selectedModel) {
        els.listingsHeading.textContent = `${selectedModel.brand} ${selectedModel.name} 정보 · 예시 매물`;
        els.listingsSubheading.textContent = `아래 예시 매물을 누르면 사진·사고·보증·시세·현장 점검으로 이어집니다.`;
      } else {
        els.listingsHeading.textContent = '전체 예시 매물 보기';
        els.listingsSubheading.textContent =
          '예시 매물을 누르면 차량 상세 화면(사진·사고이력·시세·현장 점검 연결)을 확인할 수 있습니다.';
      }

      renderSelectedModelOverview(selectedModel);

      const {
        scopedCount,
        items,
        autoExcludedSevereCount,
        autoExcludedBudgetCount,
      } = filterListings(
        listings,
        state.selectedModelId,
        state.listingFilters,
        state.budgetMax
      );

      // 상단 탭 뱃지 갱신
      els.listingsTabBadge.textContent = `${items.length}건`;
      els.listingsTabBadge.classList.toggle(
        'has-selection',
        state.selectedModelId !== 'all'
      );

      // 결과 카운트 요약
      const excludedNotes = [];
      if (autoExcludedSevereCount > 0) {
        excludedNotes.push(`침수·프레임 손상 ${autoExcludedSevereCount}건 제외`);
      }
      if (autoExcludedBudgetCount > 0) {
        excludedNotes.push(`예산 초과 ${autoExcludedBudgetCount}건 제외`);
      }
      const excludedSuffix =
        excludedNotes.length > 0 ? ` (${excludedNotes.join(', ')})` : '';
      els.listingsCountMeta.textContent = `전체 ${scopedCount}건 중 조건에 맞는 매물 ${items.length}건 표시${excludedSuffix}`;

      // 안전 자동 제외 알림 배너
      if (autoExcludedSevereCount > 0) {
        els.listingsSafetyBanner.innerHTML = `
          <div class="safety-banner">
            <span>
              <strong>안전 필터 작동:</strong> 침수 또는 프레임 손상 이력이 있는 매물 <strong>${autoExcludedSevereCount}건</strong>이 자동으로 제외되었습니다.
            </span>
            <button type="button" class="safety-banner-btn" data-action="show-severe-listings">
              경고 뱃지와 함께 보기
            </button>
          </div>
        `;
      } else {
        els.listingsSafetyBanner.innerHTML = '';
      }

      // 결과 없음 처리
      if (items.length === 0) {
        els.listingsGrid.innerHTML = `
          <div class="empty-state">
            <h4>선택한 필터 조건에 해당하는 매물이 없습니다</h4>
            <p>연식·주행거리·무사고·보증 조건을 완화하거나 필터를 초기화해 보세요.</p>
            <button type="button" class="secondary-btn" data-action="reset-listing-filters">
              매물 필터 초기화
            </button>
          </div>
        `;
        return;
      }

      // 매물 카드 렌더링
      els.listingsGrid.innerHTML = items
        .map(({ listing, risks }) => {
          const model = modelMap.get(listing.modelId);
          const modelTitle = model
            ? `${model.brand} ${model.name}`
            : listing.modelId;

          const cardClasses = ['listing-card'];
          if (risks.isSevereDamage) cardClasses.push('is-severe-damage');
          else if (risks.isOverBudget) cardClasses.push('is-over-budget');

          const warningBadges = [];
          if (risks.isFlooded) {
            warningBadges.push(
              '<span class="badge badge-warn-severe">경고 · 침수 이력</span>'
            );
          }
          if (risks.isFrameDamaged) {
            warningBadges.push(
              '<span class="badge badge-warn-severe">경고 · 프레임 손상</span>'
            );
          }
          if (risks.isOverBudget) {
            warningBadges.push(
              `<span class="badge badge-warn-budget">예산 초과 (+${formatNumber(risks.overBudgetAmount)}만원)</span>`
            );
          }

          const warningNotes = [];
          if (risks.isSevereDamage) {
            const detailText =
              listing.damageDetail ||
              '침수 또는 주요 골격(프레임) 손상 이력이 있어 구매 시 각별한 주의가 필요합니다.';
            warningNotes.push(`
              <div class="listing-warning-note is-danger">
                <strong>중대 손상 주의:</strong> ${escapeHtml(detailText)}
              </div>
            `);
          }
          if (risks.isOverBudget) {
            warningNotes.push(`
              <div class="listing-warning-note is-budget">
                설정한 최대 예산(${formatNumber(state.budgetMax)}만원)보다 <strong>${formatNumber(risks.overBudgetAmount)}만원</strong> 높은 매물입니다.
              </div>
            `);
          }

          const budgetNoteHtml = risks.isOverBudget
            ? `<span class="listing-budget-note is-over">최대 예산 +${formatNumber(risks.overBudgetAmount)}만원 초과</span>`
            : listing.price < state.budgetMin
              ? '<span class="listing-budget-note">최소 예산 이하 가성비</span>'
              : '<span class="listing-budget-note">설정 예산 범위 내</span>';

          const firstPhoto =
            Array.isArray(listing.images) &&
            listing.images.find((src) => typeof src === 'string' && src.trim());
          const thumbHtml = firstPhoto
            ? `
              <div class="listing-card-media">
                <img src="${escapeHtml(firstPhoto.trim())}" alt="${escapeHtml(modelTitle)} ${escapeHtml(listing.trim || '')} 매물 사진" loading="lazy" />
                <span class="media-kind-badge">개별 매물 사진</span>
              </div>
            `
            : '';

          return `
            <article
              class="${cardClasses.join(' ')} is-clickable"
              role="button"
              tabindex="0"
              data-action="open-listing-detail"
              data-listing-id="${escapeHtml(listing.id)}"
              aria-label="${escapeHtml(modelTitle)} ${escapeHtml(listing.trim || '')} 차량 상세 보기"
            >
              ${thumbHtml}
              <div class="listing-badges">
                <span class="badge badge-platform">예시 매물 · ${escapeHtml(listing.platform)}</span>
                ${getAccidentBadge(listing.accident)}
                ${getWarrantyBadge(listing.warranty)}
                ${warningBadges.join('')}
              </div>

              <div class="listing-header">
                <div class="listing-title-wrap">
                  <h3 class="listing-model-name">${escapeHtml(modelTitle)}</h3>
                  <p class="listing-trim">${escapeHtml(listing.trim || '기본 트림')}</p>
                  <p class="listing-submeta">${escapeHtml(listing.color || '-')} · ${escapeHtml(listing.region || '-')}</p>
                </div>

                <div class="listing-price-box">
                  <div class="listing-price">
                    ${formatNumber(listing.price)}<span class="listing-price-unit">만원</span>
                  </div>
                  ${budgetNoteHtml}
                </div>
              </div>

              <div class="listing-metrics">
                <div class="metric-cell">
                  <span class="metric-label">연식</span>
                  <span class="metric-value">${listing.year}년식</span>
                </div>
                <div class="metric-cell">
                  <span class="metric-label">주행거리</span>
                  <span class="metric-value">${formatNumber(listing.mileage)} km</span>
                </div>
                <div class="metric-cell">
                  <span class="metric-label">사고 / 보증</span>
                  <span class="metric-value">${escapeHtml(listing.accident)} · ${listing.warranty ? '보증 O' : '보증 X'}</span>
                </div>
              </div>

              ${warningNotes.join('')}

              <div class="listing-card-footer">
                <span class="listing-id-label">매물번호 ${escapeHtml(listing.id)} · ${firstPhoto ? '매물 사진 있음' : '사진 미제공'}</span>
                <div class="listing-footer-actions">
                  <button
                    type="button"
                    class="inspect-shortcut-btn"
                    data-action="inspect-listing"
                    data-model-id="${escapeHtml(listing.modelId)}"
                    data-listing-id="${escapeHtml(listing.id)}"
                  >
                    현장 점검
                  </button>
                  <span class="card-cta-link">차량 상세 &rarr;</span>
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    }

    /* 5. 2번 탭: 현장 점검 가이드 렌더링 */
    function renderInspectionView() {
      const result = evaluateInspection(
        INSPECTION_ITEMS,
        state.inspectionAnswers
      );

      // 상단 탭 뱃지 업데이트
      els.inspectionTabBadge.textContent = `${result.checkedCount}/${result.totalCount}`;
      els.inspectionTabBadge.classList.toggle(
        'has-selection',
        result.checkedCount > 0
      );

      // 체크리스트 10개 항목 렌더링
      els.inspectionChecklist.innerHTML = INSPECTION_ITEMS.map((item, idx) => {
        const status = state.inspectionAnswers[item.id] || null;
        const cardClasses = ['check-card'];
        if (item.isMajor) cardClasses.push('is-major-item');
        if (status === 'ok') cardClasses.push('is-ok');
        else if (status === 'issue') {
          cardClasses.push(item.isMajor ? 'is-issue-major' : 'is-issue-minor');
        }

        const impactHtml =
          status === 'issue'
            ? `<p class="check-impact">${escapeHtml(item.failImpact)}</p>`
            : '';

        return `
          <article class="${cardClasses.join(' ')}" data-check-id="${escapeHtml(item.id)}">
            <div class="check-card-body">
              <div class="check-card-meta">
                <span class="check-num">${String(idx + 1).padStart(2, '0')}</span>
                <span class="badge badge-category">${escapeHtml(item.category)}</span>
                ${
                  item.isMajor
                    ? '<span class="badge badge-major-tag">중대하자</span>'
                    : '<span class="badge badge-minor-tag">일반 점검</span>'
                }
              </div>
              <h3 class="check-title">${escapeHtml(item.title)}</h3>
              <p class="check-guide">${escapeHtml(item.guide)}</p>
              ${impactHtml}
            </div>

            <div class="check-actions" role="group" aria-label="${escapeHtml(item.title)} 점검 결과">
              <button
                type="button"
                class="check-toggle-btn btn-ok ${status === 'ok' ? 'is-selected' : ''}"
                data-action="set-check"
                data-check-id="${escapeHtml(item.id)}"
                data-check-status="ok"
                aria-pressed="${status === 'ok'}"
              >
                정상
              </button>
              <button
                type="button"
                class="check-toggle-btn btn-issue ${status === 'issue' ? 'is-selected' : ''}"
                data-action="set-check"
                data-check-id="${escapeHtml(item.id)}"
                data-check-status="issue"
                aria-pressed="${status === 'issue'}"
              >
                이상 있음
              </button>
            </div>
          </article>
        `;
      }).join('');

      // 우측 판정 결과 카드 렌더링
      const progressPct = Math.round(
        (result.checkedCount / result.totalCount) * 100
      );
      els.inspectionVerdictCard.className = `verdict-card is-${result.verdict}`;

      const detectedIssues = [
        ...result.majorIssues.map((item) => ({ ...item, isMajor: true })),
        ...result.minorIssues.map((item) => ({ ...item, isMajor: false })),
      ];

      const issuesListHtml =
        detectedIssues.length > 0
          ? `
            <div class="verdict-issues-block">
              <h4>발견된 이상 항목 (${detectedIssues.length}건)</h4>
              <ul class="verdict-issues-list">
                ${detectedIssues
                  .map(
                    (item) => `
                      <li>
                        <span class="badge ${item.isMajor ? 'badge-major-tag' : 'badge-minor-tag'}">${item.isMajor ? '중대' : '일반'}</span>
                        <span>${escapeHtml(item.category)} · ${escapeHtml(item.title)}</span>
                      </li>
                    `
                  )
                  .join('')}
              </ul>
            </div>
          `
          : '';

      els.inspectionVerdictCard.innerHTML = `
        <div class="verdict-eyebrow">실시간 현장 점검 판정</div>
        <div class="verdict-badge-row">
          <h3 class="verdict-title" id="inspection-verdict-label">${escapeHtml(result.label)}</h3>
          <span class="verdict-progress-pill">${result.checkedCount} / ${result.totalCount} 완료</span>
        </div>
        <div class="verdict-progress-bar" aria-hidden="true">
          <div class="verdict-progress-fill" style="width: ${progressPct}%"></div>
        </div>
        <p class="verdict-summary">${escapeHtml(result.summary)}</p>
        <p class="verdict-advice">${escapeHtml(result.advice)}</p>

        <div class="verdict-stats">
          <div>
            <span class="verdict-stat-label">정상</span>
            <span class="verdict-stat-num is-ok">${result.okCount}건</span>
          </div>
          <div>
            <span class="verdict-stat-label">일반 이상</span>
            <span class="verdict-stat-num is-minor">${result.minorIssues.length}건</span>
          </div>
          <div>
            <span class="verdict-stat-label">중대하자</span>
            <span class="verdict-stat-num is-major">${result.majorIssues.length}건</span>
          </div>
        </div>
        ${issuesListHtml}
      `;

      // 점검 대상 차종 고질병 참고 카드 렌더링
      const targetModelId =
        state.inspectionModelId ||
        (state.selectedModelId !== 'all' ? state.selectedModelId : null);
      const targetModel = targetModelId ? modelMap.get(targetModelId) : null;

      const modelOptionsHtml = [
        '<option value="">차종 선택 안 함</option>',
        ...models.map(
          (m) =>
            `<option value="${escapeHtml(m.id)}" ${targetModel && targetModel.id === m.id ? 'selected' : ''}>${escapeHtml(m.brand)} ${escapeHtml(m.name)}</option>`
        ),
      ].join('');

      const modelIssuesHtml = targetModel
        ? `
          <ul class="inspection-model-issues">
            ${(targetModel.chronicIssues || [])
              .map(
                (issue) => `
                  <li>
                    <strong>[${escapeHtml(issue.severity)}] ${escapeHtml(issue.name)}</strong>
                    <span>${escapeHtml(issue.description)}</span>
                  </li>
                `
              )
              .join('')}
          </ul>
        `
        : '<p class="panel-help">점검할 차종을 선택하면 해당 차종의 대표 고질병 체크포인트를 함께 확인할 수 있습니다.</p>';

      const activeListing =
        state.inspectionListingId
          ? listings.find((item) => item.id === state.inspectionListingId)
          : null;
      const listingBannerHtml =
        activeListing && targetModel && activeListing.modelId === targetModel.id
          ? `
            <div class="inspection-listing-banner">
              <strong>점검 중인 예시 매물</strong>
              <span>${escapeHtml(targetModel.brand)} ${escapeHtml(targetModel.name)} ${escapeHtml(activeListing.trim || '')} · ${activeListing.year}년식 · ${formatNumber(activeListing.mileage)} km (${escapeHtml(activeListing.id)})</span>
            </div>
          `
          : '';

      els.inspectionModelContext.innerHTML = `
        <h3>차종별 고질병 추가 체크</h3>
        ${listingBannerHtml}
        <label class="select-field" style="margin-top: 8px;">
          <span>점검 대상 차종</span>
          <select id="inspection-model-select" aria-label="현장 점검 대상 차종 선택">
            ${modelOptionsHtml}
          </select>
        </label>
        ${modelIssuesHtml}
      `;
    }

    /* 6. 3번 탭: 유지관리 & 정비소 렌더링 */
    function renderMaintenanceView() {
      const diag = diagnoseMaintenance(state.maintenanceMileage);

      els.maintenanceMileageInput.value = diag.mileage;
      els.mileagePresetBtns.forEach((btn) => {
        btn.classList.toggle(
          'is-active',
          Number(btn.dataset.mileagePreset) === diag.mileage
        );
      });

      const costText =
        diag.dueCount > 0
          ? `${formatNumber(diag.estimatedMinCost)}~${formatNumber(diag.estimatedMaxCost)}만원`
          : '0만원';

      els.maintenanceSummaryKpis.innerHTML = `
        <div class="maint-kpi">
          <span class="maint-kpi-label">교환 필요</span>
          <span class="maint-kpi-value is-due">${diag.dueCount}종</span>
        </div>
        <div class="maint-kpi">
          <span class="maint-kpi-label">교환 임박</span>
          <span class="maint-kpi-value is-soon">${diag.soonCount}종</span>
        </div>
        <div class="maint-kpi">
          <span class="maint-kpi-label">예상 교환비</span>
          <span class="maint-kpi-value is-cost">${costText}</span>
        </div>
      `;

      els.maintenanceResultsMeta.textContent =
        diag.mileage > 0
          ? `주행거리 ${formatNumber(diag.mileage)} km 기준 · 교환 필요 ${diag.dueCount}종, 교환 임박 ${diag.soonCount}종, 양호 ${diag.goodCount}종`
          : '주행거리 0 km 기준 · 모든 소모품이 양호 상태입니다. 실제 매물 주행거리를 입력해 보세요.';

      els.maintenanceResultsGrid.innerHTML = diag.items
        .map((item) => {
          const badgeClass =
            item.status === 'due'
              ? 'badge-maint-due'
              : item.status === 'soon'
                ? 'badge-maint-soon'
                : 'badge-maint-good';

          return `
            <article class="maint-card is-${item.status}" data-maint-id="${escapeHtml(item.id)}">
              <div class="maint-card-top">
                <div class="maint-card-badges">
                  <span class="badge ${badgeClass}">${escapeHtml(item.statusLabel)}</span>
                  <span class="badge badge-category">${escapeHtml(item.category)}</span>
                </div>
                <span class="maint-interval">권장 주기 ${formatNumber(item.intervalKm)} km</span>
              </div>

              <h4 class="maint-name">${escapeHtml(item.name)}</h4>
              <p class="maint-status-note">${escapeHtml(item.statusNote)}</p>
              <p class="maint-tip">${escapeHtml(item.tip)}</p>

              <div class="maint-cost-row">
                <span>예상 교환 비용 (부품+공임)</span>
                <strong>${item.estimatedCost.min}~${item.estimatedCost.max}만원</strong>
              </div>
            </article>
          `;
        })
        .join('');
    }

    function updateMapSearchLinks() {
      const { query, naverUrl, kakaoUrl } = buildMapSearchLinks(
        state.shopRegion,
        state.shopSubRegion
      );

      els.shopQueryPreview.innerHTML = `검색어: <strong>${escapeHtml(query)}</strong>`;
      els.naverMapSearchBtn.href = naverUrl;
      els.kakaoMapSearchBtn.href = kakaoUrl;
    }

    function switchTab(tabName) {
      state.activeTab = tabName;

      els.tabButtons.forEach((btn) => {
        const active = btn.dataset.tab === tabName;
        btn.classList.toggle('is-active', active);
        if (btn.matches('.tab-btn')) {
          btn.setAttribute('aria-selected', String(active));
        } else if (active) {
          btn.setAttribute('aria-current', 'page');
        } else {
          btn.removeAttribute('aria-current');
        }
      });

      const panels = {
        home: els.tabPanelHome,
        recommend: els.tabPanelRecommend,
        inspection: els.tabPanelInspection,
        maintenance: els.tabPanelMaintenance,
        listings: els.tabPanelListings,
      };

      Object.entries(panels).forEach(([key, panel]) => {
        const active = key === tabName;
        panel.hidden = !active;
        panel.classList.toggle('is-active', active);
      });

      if (tabName === 'listings') {
        syncListingFilterInputs();
        renderListingsView();
      } else if (tabName === 'inspection') {
        renderInspectionView();
      } else if (tabName === 'maintenance') {
        renderMaintenanceView();
        updateMapSearchLinks();
      }
    }

    function resetListingFilters() {
      state.listingFilters = { ...DEFAULT_LISTING_FILTERS };
      syncListingFilterInputs();
      renderListingsView();
    }

    /* 5. 화면 진입과 주요 메뉴 */
    const welcomeKey = 'carpick-welcome-completed';
    let hasEntered = false;
    try {
      hasEntered = localStorage.getItem(welcomeKey) === '1';
    } catch {
      // 저장소를 사용할 수 없는 브라우저에서도 현재 방문은 계속 진행한다.
    }

    els.welcome.hidden = hasEntered;
    els.shell.hidden = !hasEntered;

    function openTabFromMenu(tab) {
      if (tab === 'recommend' && state.recommendStep !== 'results') {
        openFilterSheet('start');
        return;
      }
      switchTab(tab);
      window.scrollTo(0, 0);
    }

    els.enter.addEventListener('click', () => {
      els.welcome.hidden = true;
      els.shell.hidden = false;
      switchTab('home');
      window.scrollTo(0, 0);
      els.homeTitle.focus({ preventScroll: true });
      try {
        localStorage.setItem(welcomeKey, '1');
      } catch {
        // 브라우저에 저장하지 못해도 메인 홈은 사용할 수 있다.
      }
    });

    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => openTabFromMenu(btn.dataset.tab));
    });

    els.startRecommendBtn.addEventListener('click', () => openFilterSheet('start'));
    els.openFilterBtn.addEventListener('click', () => openFilterSheet('edit'));
    els.backToHomeBtn.addEventListener('click', () => openTabFromMenu('home'));
    els.homeToInspectionBtn.addEventListener('click', () => openTabFromMenu('inspection'));
    els.homeToMaintenanceBtn.addEventListener('click', () => openTabFromMenu('maintenance'));

    els.closeFilterBtn.addEventListener('click', closeFilterSheet);
    els.cancelFilterBtn.addEventListener('click', closeFilterSheet);

    els.filterSheet.addEventListener('click', (e) => {
      if (e.target === els.filterSheet) closeFilterSheet();
    });

    // 차종 상세 시트 닫기 & 하단 버튼
    els.closeDetailBtn.addEventListener('click', closeDetailSheet);
    els.detailSheet.addEventListener('click', (e) => {
      if (e.target === els.detailSheet) closeDetailSheet();
    });

    els.detailInspectBtn.addEventListener('click', () => {
      if (!detailModelId) return;
      state.inspectionModelId = detailModelId;
      state.inspectionListingId = null;
      closeDetailSheet();
      switchTab('inspection');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    els.detailListingsBtn.addEventListener('click', () => {
      if (!detailModelId) return;
      state.selectedModelId = detailModelId;
      state.listingFilters = { ...DEFAULT_LISTING_FILTERS };
      closeDetailSheet();
      switchTab('listings');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 차량(개별 매물) 상세 시트 & 섹션 점프 & 갤러리 & 라이트박스
    els.closeListingDetailBtn.addEventListener('click', closeListingDetailSheet);
    els.listingDetailCloseFooterBtn.addEventListener('click', closeListingDetailSheet);
    els.listingDetailSheet.addEventListener('click', (e) => {
      if (e.target === els.listingDetailSheet) closeListingDetailSheet();
    });

    els.listingDetailInspectBtn.addEventListener('click', () => {
      if (!activeListingDetailId) return;
      const listing = listings.find((item) => item.id === activeListingDetailId);
      if (!listing) return;
      state.inspectionModelId = listing.modelId;
      state.inspectionListingId = listing.id;
      closeListingDetailSheet();
      switchTab('inspection');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    els.listingJumpBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetEl = document.getElementById(btn.dataset.jumpTarget);
        if (!targetEl) return;
        els.listingJumpBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    els.listingDetailBody.addEventListener('click', (e) => {
      if (!galleryState.items.length) return;
      const prevBtn = e.target.closest('[data-action="gallery-prev"]');
      if (prevBtn) {
        galleryState.index = (galleryState.index - 1 + galleryState.items.length) % galleryState.items.length;
        const wrap = document.getElementById('listing-gallery-wrap');
        if (wrap) wrap.innerHTML = renderGalleryHtml();
        return;
      }

      const nextBtn = e.target.closest('[data-action="gallery-next"]');
      if (nextBtn) {
        galleryState.index = (galleryState.index + 1) % galleryState.items.length;
        const wrap = document.getElementById('listing-gallery-wrap');
        if (wrap) wrap.innerHTML = renderGalleryHtml();
        return;
      }

      const dotBtn = e.target.closest('[data-action="gallery-dot"]');
      if (dotBtn) {
        galleryState.index = Number(dotBtn.dataset.index) || 0;
        const wrap = document.getElementById('listing-gallery-wrap');
        if (wrap) wrap.innerHTML = renderGalleryHtml();
        return;
      }

      if (e.target.closest('[data-action="gallery-zoom"]')) {
        openLightbox(galleryState.items, galleryState.index);
      }
    });

    els.listingDetailBody.addEventListener(
      'error',
      (event) => {
        if (event.target && event.target.tagName === 'IMG' && event.target.closest('#listing-gallery-wrap')) {
          galleryState.items.splice(galleryState.index, 1);
          if (galleryState.index >= galleryState.items.length) {
            galleryState.index = Math.max(0, galleryState.items.length - 1);
          }
          const wrap = document.getElementById('listing-gallery-wrap');
          if (wrap) wrap.innerHTML = renderGalleryHtml();
        }
      },
      true
    );

    els.closeLightboxBtn.addEventListener('click', closeLightbox);
    els.photoLightbox.addEventListener('click', (e) => {
      if (e.target === els.photoLightbox) closeLightbox();
    });
    els.lightboxPrevBtn.addEventListener('click', () => {
      if (lightboxState.items.length <= 1) return;
      lightboxState.index = (lightboxState.index - 1 + lightboxState.items.length) % lightboxState.items.length;
      renderLightboxFrame();
    });
    els.lightboxNextBtn.addEventListener('click', () => {
      if (lightboxState.items.length <= 1) return;
      lightboxState.index = (lightboxState.index + 1) % lightboxState.items.length;
      renderLightboxFrame();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!els.photoLightbox.hidden) closeLightbox();
      else if (!els.listingDetailSheet.hidden) closeListingDetailSheet();
      else if (!els.detailSheet.hidden) closeDetailSheet();
      else if (!els.filterSheet.hidden) closeFilterSheet();
    });

    // 조건 수정 시트: 예산 슬라이더 (draft만 갱신, '적용' 클릭 시 결과 반영)
    els.budgetMinSlider.addEventListener('input', (e) => {
      const nextMin = clampBudget(e.target.value);
      draft.budgetMin = Math.min(nextMin, draft.budgetMax);
      syncDraftBudgetUI();
    });

    els.budgetMaxSlider.addEventListener('input', (e) => {
      const nextMax = clampBudget(e.target.value);
      draft.budgetMax = Math.max(nextMax, draft.budgetMin);
      syncDraftBudgetUI();
    });

    // 조건 수정 시트: 예산 숫자 입력
    els.budgetMinInput.addEventListener('change', (e) => {
      const nextMin = clampBudget(e.target.value);
      draft.budgetMin = Math.min(nextMin, draft.budgetMax);
      syncDraftBudgetUI();
    });

    els.budgetMaxInput.addEventListener('change', (e) => {
      const nextMax = clampBudget(e.target.value);
      draft.budgetMax = Math.max(nextMax, draft.budgetMin);
      syncDraftBudgetUI();
    });

    // 조건 수정 시트: 예산 빠른 프리셋
    els.budgetPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const [minVal, maxVal] = btn.dataset.budgetPreset.split(',').map(Number);
        draft.budgetMin = minVal;
        draft.budgetMax = maxVal;
        syncDraftBudgetUI();
      });
    });

    // 조건 수정 시트: 6가지 가치 슬라이더
    els.weightSlidersContainer.addEventListener('input', (e) => {
      const slider = e.target.closest('.weight-slider');
      if (!slider) return;
      const key = slider.dataset.weightKey;
      const val = Math.min(10, Math.max(1, Number(slider.value) || 1));
      draft.weights[key] = val;

      const valEl = document.getElementById(`value-${key}`);
      if (valEl) valEl.textContent = `${val}점`;
      updateSliderTrack(slider);
      syncWeightPresetButtons();
    });

    // 조건 수정 시트: 가치 성향 프리셋
    els.weightPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = WEIGHT_PRESETS[btn.dataset.weightPreset];
        if (!preset) return;
        draft.weights = { ...preset };
        renderWeightSliders();
        syncWeightPresetButtons();
      });
    });

    // 조건 수정 시트: 가중치 초기화
    els.resetWeightsBtn.addEventListener('click', () => {
      draft.weights = { ...WEIGHT_PRESETS.balanced };
      renderWeightSliders();
      syncWeightPresetButtons();
    });

    // 조건 수정 시트: 하단 '적용'/'추천 결과 보기' 버튼 (추천 결과 갱신)
    els.applyRecommendBtn.addEventListener('click', () => {
      const nextMin = clampBudget(els.budgetMinInput.value);
      const nextMax = clampBudget(els.budgetMaxInput.value);
      state.budgetMin = Math.min(nextMin, nextMax);
      state.budgetMax = Math.max(nextMin, nextMax);
      state.weights = { ...draft.weights };
      state.recommendStep = 'results';
      closeFilterSheet();
      syncRecommendStepView();
      syncCommittedBudgetUI();
      renderRecommendations(true);
      switchTab('recommend');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 깨진 이미지 발생 시 빈 박스가 남지 않도록 미디어 영역 제거
    function handleBrokenMedia(event) {
      if (event.target && event.target.tagName === 'IMG') {
        const mediaWrap =
          event.target.closest('.model-media') ||
          event.target.closest('.listing-card-media');
        if (mediaWrap) mediaWrap.remove();
      }
    }
    els.resultsGrid.addEventListener('error', handleBrokenMedia, true);
    els.detailSheetBody.addEventListener('error', handleBrokenMedia, true);
    els.selectedModelOverview.addEventListener('error', handleBrokenMedia, true);
    els.listingsGrid.addEventListener('error', handleBrokenMedia, true);

    function openModelFromCard(modelId) {
      if (!modelId) return;
      state.selectedModelId = modelId;
      state.listingFilters = { ...DEFAULT_LISTING_FILTERS };
      switchTab('listings');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // 1번 탭: 추천 카드 클릭 -> 차종 정보 & 예시 매물 목록 / 빈 상태 액션
    els.resultsGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-action="open-model-listings"]');
      if (card) {
        openModelFromCard(card.dataset.modelId);
        return;
      }

      if (e.target.closest('#open-filter-empty-btn')) {
        openFilterSheet('edit');
        return;
      }

      if (e.target.closest('#reset-budget-empty-btn')) {
        state.budgetMin = 900;
        state.budgetMax = 5000;
        syncCommittedBudgetUI();
        renderRecommendations(true);
      }
    });

    els.resultsGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('[data-action="open-model-listings"]');
      if (!card) return;
      e.preventDefault();
      openModelFromCard(card.dataset.modelId);
    });

    els.selectedModelOverview.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="zoom-selected-model-photo"]')) {
        const selectedModel = modelMap.get(state.selectedModelId);
        if (selectedModel && selectedModel.image) {
          openLightbox(
            [
              {
                src: selectedModel.image.trim(),
                kindLabel: '차종 대표 사진',
                caption: `${selectedModel.brand} ${selectedModel.name} 대표 사진`,
              },
            ],
            0
          );
        }
      }
    });

    // 2번 탭: 뒤로가기 및 상단 필터 이벤트
    els.backToRecommendBtn.addEventListener('click', () => {
      state.recommendStep = 'results';
      syncRecommendStepView();
      switchTab('recommend');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    els.filterModelSelect.addEventListener('change', (e) => {
      state.selectedModelId = e.target.value;
      renderListingsView();
    });

    els.filterMinYear.addEventListener('change', (e) => {
      state.listingFilters.minYear = Number(e.target.value) || 0;
      renderListingsView();
    });

    els.filterMaxMileage.addEventListener('change', (e) => {
      state.listingFilters.maxMileage = Number(e.target.value) || 0;
      renderListingsView();
    });

    els.filterSortBy.addEventListener('change', (e) => {
      state.listingFilters.sortBy = e.target.value;
      renderListingsView();
    });

    els.filterAccidentFree.addEventListener('change', (e) => {
      state.listingFilters.accidentFreeOnly = e.target.checked;
      renderListingsView();
    });

    els.filterWarrantyOnly.addEventListener('change', (e) => {
      state.listingFilters.warrantyOnly = e.target.checked;
      renderListingsView();
    });

    els.filterExcludeSevere.addEventListener('change', (e) => {
      state.listingFilters.excludeSevereDamage = e.target.checked;
      renderListingsView();
    });

    els.filterExcludeOverBudget.addEventListener('change', (e) => {
      state.listingFilters.excludeOverBudget = e.target.checked;
      renderListingsView();
    });

    els.resetListingFiltersBtn.addEventListener('click', resetListingFilters);

    // 안전 배너의 '경고 뱃지와 함께 보기' 버튼
    els.listingsSafetyBanner.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="show-severe-listings"]')) {
        state.listingFilters.excludeSevereDamage = false;
        syncListingFilterInputs();
        renderListingsView();
      }
    });

    // 매물 빈 상태의 필터 초기화, 매물 카드 클릭(차량 상세), 현장 점검 바로가기 버튼
    els.listingsGrid.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="reset-listing-filters"]')) {
        resetListingFilters();
        return;
      }

      const inspectBtn = e.target.closest('[data-action="inspect-listing"]');
      if (inspectBtn) {
        state.inspectionModelId = inspectBtn.dataset.modelId;
        state.inspectionListingId = inspectBtn.dataset.listingId || null;
        switchTab('inspection');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const listingCard = e.target.closest('[data-action="open-listing-detail"]');
      if (listingCard) {
        openListingDetailSheet(listingCard.dataset.listingId);
      }
    });

    els.listingsGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('[data-action="inspect-listing"]')) return;
      const listingCard = e.target.closest('[data-action="open-listing-detail"]');
      if (!listingCard) return;
      e.preventDefault();
      openListingDetailSheet(listingCard.dataset.listingId);
    });

    // 2번 탭: 현장 점검 체크리스트 [정상] / [이상 있음] 토글
    els.inspectionChecklist.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="set-check"]');
      if (!btn) return;
      const checkId = btn.dataset.checkId;
      const nextStatus = btn.dataset.checkStatus;
      // 같은 버튼을 다시 누르면 미점검 상태로 토글
      if (state.inspectionAnswers[checkId] === nextStatus) {
        delete state.inspectionAnswers[checkId];
      } else {
        state.inspectionAnswers[checkId] = nextStatus;
      }
      renderInspectionView();
    });

    els.inspectionMarkAllOkBtn.addEventListener('click', () => {
      INSPECTION_ITEMS.forEach((item) => {
        state.inspectionAnswers[item.id] = 'ok';
      });
      renderInspectionView();
    });

    els.inspectionResetBtn.addEventListener('click', () => {
      state.inspectionAnswers = {};
      renderInspectionView();
    });

    els.inspectionModelContext.addEventListener('change', (e) => {
      if (e.target.id === 'inspection-model-select') {
        state.inspectionModelId = e.target.value || null;
        state.inspectionListingId = null;
        renderInspectionView();
      }
    });

    // 3번 탭: 주행거리 소모품 진단기 이벤트
    function applyMileageDiagnosis() {
      const val = Number(els.maintenanceMileageInput.value);
      state.maintenanceMileage = Number.isNaN(val)
        ? 0
        : Math.max(0, Math.min(500000, Math.round(val)));
      renderMaintenanceView();
    }

    els.diagnoseMileageBtn.addEventListener('click', applyMileageDiagnosis);

    els.maintenanceMileageInput.addEventListener('change', applyMileageDiagnosis);
    els.maintenanceMileageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyMileageDiagnosis();
    });

    els.mileagePresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.maintenanceMileage = Number(btn.dataset.mileagePreset) || 0;
        renderMaintenanceView();
      });
    });

    // 3번 탭: 지역 선택 기반 네이버 지도 / 카카오맵 링크 갱신
    els.shopRegionSelect.addEventListener('change', (e) => {
      state.shopRegion = e.target.value;
      updateMapSearchLinks();
    });

    els.shopSubregionInput.addEventListener('input', (e) => {
      state.shopSubRegion = e.target.value;
      updateMapSearchLinks();
    });

    /* 7. 초기 화면 렌더링 */
    renderWeightSliders();
    populateModelSelect();
    syncRecommendStepView();
    syncCommittedBudgetUI();
    syncDraftBudgetUI();
    syncWeightPresetButtons();
    syncListingFilterInputs();
    renderRecommendations();
    renderListingsView();
    renderInspectionView();
    renderMaintenanceView();
    updateMapSearchLinks();
    refreshMarketPrices();
    switchTab('home');
  });
})();