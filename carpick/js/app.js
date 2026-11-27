/**
 * 카픽(CarPick) 메인 애플리케이션 (app.js)
 *
 * 구성:
 * - 1번 탭 '맞춤 차종 추천':
 *   - 예산 범위(최소~최대) 필터링 & 6가지 가치 중요도(1~10점) 가중치 매칭
 *   - 상위 3개 차종 카드 렌더링 (차종명, 매칭률, 대표 고질병 요약, 추천 매물 보기 버튼)
 * - 2번 탭 '추천 매물 보기':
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
    activeTab: 'recommend',
    budgetMin: 900,
    budgetMax: 5000,
    weights: { ...WEIGHT_PRESETS.balanced },
    selectedModelId: 'all',
    listingFilters: { ...DEFAULT_LISTING_FILTERS },
    inspectionAnswers: {},
    inspectionModelId: null,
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
    const models = window.CAR_MODELS || [];
    const listings = window.CAR_LISTINGS || [];
    const modelMap = new Map(models.map((m) => [m.id, m]));

    const els = {
      tabButtons: document.querySelectorAll('.tab-btn'),
      tabPanelRecommend: document.getElementById('tab-panel-recommend'),
      tabPanelInspection: document.getElementById('tab-panel-inspection'),
      tabPanelMaintenance: document.getElementById('tab-panel-maintenance'),
      tabPanelListings: document.getElementById('tab-panel-listings'),
      inspectionTabBadge: document.getElementById('inspection-tab-badge'),
      listingsTabBadge: document.getElementById('listings-tab-badge'),

      // 1번 탭 요소
      budgetReadout: document.getElementById('budget-readout'),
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

      // 추천 매물 보기 요소
      backToRecommendBtn: document.getElementById('back-to-recommend-btn'),
      listingsHeading: document.getElementById('listings-heading'),
      listingsSubheading: document.getElementById('listings-subheading'),
      listingsBudgetPill: document.getElementById('listings-budget-pill'),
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
          const val = state.weights[key];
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

    /* 2. 예산 UI 동기화 */
    function syncBudgetUI() {
      els.budgetMinInput.value = state.budgetMin;
      els.budgetMaxInput.value = state.budgetMax;
      els.budgetMinSlider.value = state.budgetMin;
      els.budgetMaxSlider.value = state.budgetMax;
      const budgetText = `${formatNumber(state.budgetMin)} ~ ${formatNumber(state.budgetMax)}만원`;
      els.budgetReadout.textContent = budgetText;
      els.listingsBudgetPill.textContent = `설정 예산 ${budgetText}`;

      const span = BUDGET_LIMIT.max - BUDGET_LIMIT.min;
      const leftPct = ((state.budgetMin - BUDGET_LIMIT.min) / span) * 100;
      const rightPct = ((BUDGET_LIMIT.max - state.budgetMax) / span) * 100;
      els.budgetRangeFill.style.left = `${leftPct}%`;
      els.budgetRangeFill.style.right = `${rightPct}%`;
      els.budgetMinSlider.style.zIndex =
        state.budgetMin >= BUDGET_LIMIT.max - BUDGET_LIMIT.step ? '4' : '2';
      els.budgetMaxSlider.style.zIndex = '3';

      els.budgetPresetBtns.forEach((btn) => {
        const [pMin, pMax] = btn.dataset.budgetPreset.split(',').map(Number);
        btn.classList.toggle(
          'is-active',
          state.budgetMin === pMin && state.budgetMax === pMax
        );
      });
    }

    function syncWeightPresetButtons() {
      els.weightPresetBtns.forEach((btn) => {
        const preset = WEIGHT_PRESETS[btn.dataset.weightPreset];
        const isMatch =
          preset &&
          SCORE_META.every(({ key }) => state.weights[key] === preset[key]);
        btn.classList.toggle('is-active', Boolean(isMatch));
      });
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

    /* 3. 1번 탭: 상위 3개 추천 차종 카드 렌더링 */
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
        els.prioritySummary.innerHTML = priorityKeys
          .map(
            (key) =>
              `<span class="priority-pill">핵심 가치 · ${escapeHtml(labels[key] || key)} (${state.weights[key]}점)</span>`
          )
          .join('');
      } else {
        els.prioritySummary.innerHTML =
          '<span class="priority-pill">전체 가치 균형 매칭</span>';
      }

      if (topModels.length === 0) {
        els.resultsMeta.textContent = `예산 ${formatNumber(state.budgetMin)}~${formatNumber(state.budgetMax)}만원 조건에 일치하는 차종이 없습니다.`;
        els.resultsGrid.innerHTML = `
          <div class="empty-state">
            <h4>설정한 예산 범위에 해당하는 차종이 없습니다</h4>
            <p>현재 카픽 DB 차종의 시세 범위는 950만원 ~ 4,950만원입니다. 예산 범위를 넓혀 다시 확인해 보세요.</p>
            <button type="button" class="secondary-btn" id="reset-budget-empty-btn">전체 예산(900~5,000만원)으로 보기</button>
          </div>
        `;
        return;
      }

      els.resultsMeta.textContent = `예산 ${formatNumber(state.budgetMin)}~${formatNumber(state.budgetMax)}만원 내 ${eligibleCount}개 차종 중 상위 ${topModels.length}종 추천`;

      els.resultsGrid.innerHTML = topModels
        .map(({ model, matchRate }, index) => {
          const rank = index + 1;
          const rankLabel = rank === 1 ? '1위 · 최적 추천' : `${rank}위 추천`;
          const modelListings = getListingsForModel(model.id);
          const inBudgetListings = modelListings.filter(
            (item) =>
              item.price >= state.budgetMin && item.price <= state.budgetMax
          );

          const sortedIssues = [...(model.chronicIssues || [])].sort(
            (a, b) =>
              (SEVERITY_ORDER[b.severity] || 0) -
              (SEVERITY_ORDER[a.severity] || 0)
          );
          const summarizedIssues = sortedIssues.slice(0, 2);

          const scoreItemsHtml = SCORE_META.map(({ key, label }) => {
            const scoreVal = model.scores[key];
            const isPriority = priorityKeys.includes(key);
            return `
              <div class="score-item ${isPriority ? 'is-priority' : ''}">
                <div class="score-item-top">
                  <span class="score-item-label">${escapeHtml(labels[key] || label)}</span>
                  <span class="score-item-num">${scoreVal}</span>
                </div>
                <div class="score-bar-track">
                  <div class="score-bar-fill" style="width: ${scoreVal}%"></div>
                </div>
              </div>
            `;
          }).join('');

          const issuesHtml = summarizedIssues
            .map(
              (issue) => `
                <li class="issue-item">
                  <div class="issue-head">
                    <span class="severity-badge ${getSeverityClass(issue.severity)}">${escapeHtml(issue.severity)}</span>
                    <span class="issue-name">${escapeHtml(issue.name)}</span>
                    <span class="issue-cost">${escapeHtml(issue.estimatedCost)}</span>
                  </div>
                  <p class="issue-desc">${escapeHtml(issue.description)}</p>
                </li>
              `
            )
            .join('');

          const extraIssueCount =
            sortedIssues.length - summarizedIssues.length;

          return `
            <article class="model-card ${rank === 1 ? 'is-rank-1' : ''}" data-model-id="${escapeHtml(model.id)}">
              <div class="card-top">
                <div class="card-identity">
                  <div class="rank-row">
                    <span class="rank-badge">${rankLabel}</span>
                    <span class="segment-tag">${escapeHtml(model.segment)} · ${escapeHtml(model.fuelType)}</span>
                  </div>
                  <h4 class="model-name">
                    <span class="brand-prefix">${escapeHtml(model.brand)}</span>${escapeHtml(model.name)}
                  </h4>
                  <div class="model-specs">
                    <span>${escapeHtml(model.generation)}</span>
                    <span>${escapeHtml(model.engine)}</span>
                    <span class="model-price-range">시세 ${formatNumber(model.priceRange.min)}~${formatNumber(model.priceRange.max)}만원</span>
                  </div>
                </div>

                <div class="match-box" aria-label="가치 매칭률 ${matchRate.toFixed(1)}퍼센트">
                  <span class="match-label">가치 매칭률</span>
                  <span class="match-value">${matchRate.toFixed(1)}%</span>
                </div>
              </div>

              <p class="model-summary">${escapeHtml(model.summary)}</p>

              <div class="score-grid" aria-label="6가지 가치 점수">
                ${scoreItemsHtml}
              </div>

              <div class="issues-box">
                <div class="issues-header">
                  <span class="issues-title">대표 고질병 요약</span>
                  <span class="issues-count">주요 점검 항목 ${sortedIssues.length}건${extraIssueCount > 0 ? ` 중 핵심 ${summarizedIssues.length}건` : ''}</span>
                </div>
                <ul class="issues-list">
                  ${issuesHtml}
                </ul>
              </div>

              <div class="card-footer">
                <p class="listing-stat">
                  등록 매물 <strong>${modelListings.length}건</strong>
                  (예산 내 <strong>${inBudgetListings.length}건</strong>)
                </p>
                <button
                  type="button"
                  class="view-listings-btn"
                  data-action="view-listings"
                  data-model-id="${escapeHtml(model.id)}"
                >
                  이 차종의 추천 매물 보기
                  <span aria-hidden="true">&rarr;</span>
                </button>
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

    /* 4. 2번 탭: 추천 매물 보기 렌더링 */
    function renderListingsView() {
      const selectedModel =
        state.selectedModelId !== 'all'
          ? modelMap.get(state.selectedModelId)
          : null;

      if (selectedModel) {
        els.listingsHeading.textContent = `${selectedModel.brand} ${selectedModel.name} 추천 매물`;
        els.listingsSubheading.textContent = `${selectedModel.generation} · ${selectedModel.engine} · 대표 시세 ${formatNumber(selectedModel.priceRange.min)}~${formatNumber(selectedModel.priceRange.max)}만원`;
      } else {
        els.listingsHeading.textContent = '전체 추천 매물 보기';
        els.listingsSubheading.textContent =
          '카픽에 등록된 인기 10개 차종의 샘플 매물을 연식·주행거리·사고이력·보증 조건으로 비교해 보세요.';
      }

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

          return `
            <article class="${cardClasses.join(' ')}" data-listing-id="${escapeHtml(listing.id)}">
              <div class="listing-badges">
                <span class="badge badge-platform">${escapeHtml(listing.platform)}</span>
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
                <span class="listing-id-label">매물번호 ${escapeHtml(listing.id)}</span>
                <div class="listing-footer-actions">
                  <button
                    type="button"
                    class="inspect-shortcut-btn"
                    data-action="inspect-listing"
                    data-model-id="${escapeHtml(listing.modelId)}"
                  >
                    현장 점검
                  </button>
                  <a
                    href="${escapeHtml(listing.url)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="external-link-btn"
                  >
                    ${escapeHtml(listing.platform)}에서 매물 보기
                    <span aria-hidden="true">&#8599;</span>
                  </a>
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

      els.inspectionModelContext.innerHTML = `
        <h3>차종별 고질병 추가 체크</h3>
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
        btn.setAttribute('aria-selected', String(active));
      });

      const panels = {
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

    /* 5. 이벤트 리스너 등록 */
    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // 1번 탭: 예산 슬라이더
    els.budgetMinSlider.addEventListener('input', (e) => {
      const nextMin = clampBudget(e.target.value);
      state.budgetMin = Math.min(nextMin, state.budgetMax);
      syncBudgetUI();
      renderRecommendations();
    });

    els.budgetMaxSlider.addEventListener('input', (e) => {
      const nextMax = clampBudget(e.target.value);
      state.budgetMax = Math.max(nextMax, state.budgetMin);
      syncBudgetUI();
      renderRecommendations();
    });

    // 1번 탭: 예산 숫자 입력
    els.budgetMinInput.addEventListener('change', (e) => {
      const nextMin = clampBudget(e.target.value);
      state.budgetMin = Math.min(nextMin, state.budgetMax);
      syncBudgetUI();
      renderRecommendations();
    });

    els.budgetMaxInput.addEventListener('change', (e) => {
      const nextMax = clampBudget(e.target.value);
      state.budgetMax = Math.max(nextMax, state.budgetMin);
      syncBudgetUI();
      renderRecommendations();
    });

    // 1번 탭: 예산 빠른 프리셋
    els.budgetPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const [minVal, maxVal] = btn.dataset.budgetPreset.split(',').map(Number);
        state.budgetMin = minVal;
        state.budgetMax = maxVal;
        syncBudgetUI();
        renderRecommendations(true);
      });
    });

    // 1번 탭: 6가지 가치 슬라이더
    els.weightSlidersContainer.addEventListener('input', (e) => {
      const slider = e.target.closest('.weight-slider');
      if (!slider) return;
      const key = slider.dataset.weightKey;
      const val = Math.min(10, Math.max(1, Number(slider.value) || 1));
      state.weights[key] = val;

      const valEl = document.getElementById(`value-${key}`);
      if (valEl) valEl.textContent = `${val}점`;
      updateSliderTrack(slider);
      syncWeightPresetButtons();
      renderRecommendations();
    });

    // 1번 탭: 가치 성향 프리셋
    els.weightPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = WEIGHT_PRESETS[btn.dataset.weightPreset];
        if (!preset) return;
        state.weights = { ...preset };
        renderWeightSliders();
        syncWeightPresetButtons();
        renderRecommendations(true);
      });
    });

    // 1번 탭: 가중치 초기화
    els.resetWeightsBtn.addEventListener('click', () => {
      state.weights = { ...WEIGHT_PRESETS.balanced };
      renderWeightSliders();
      syncWeightPresetButtons();
      renderRecommendations(true);
    });

    // 1번 탭: 추천 결과 보기 버튼
    els.applyRecommendBtn.addEventListener('click', () => {
      const nextMin = clampBudget(els.budgetMinInput.value);
      const nextMax = clampBudget(els.budgetMaxInput.value);
      state.budgetMin = Math.min(nextMin, nextMax);
      state.budgetMax = Math.max(nextMin, nextMax);
      syncBudgetUI();
      renderRecommendations(true);
      els.resultsGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // 1번 탭: 추천 카드 내 버튼 위임 ('이 차종의 추천 매물 보기' / 빈 상태 예산 초기화)
    els.resultsGrid.addEventListener('click', (e) => {
      const listingsBtn = e.target.closest('[data-action="view-listings"]');
      if (listingsBtn) {
        state.selectedModelId = listingsBtn.dataset.modelId;
        state.listingFilters = { ...DEFAULT_LISTING_FILTERS };
        switchTab('listings');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (e.target.closest('#reset-budget-empty-btn')) {
        state.budgetMin = 900;
        state.budgetMax = 5000;
        syncBudgetUI();
        renderRecommendations(true);
      }
    });

    // 2번 탭: 뒤로가기 및 상단 필터 이벤트
    els.backToRecommendBtn.addEventListener('click', () => {
      switchTab('recommend');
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

    // 매물 빈 상태의 필터 초기화 & 현장 점검 바로가기 버튼
    els.listingsGrid.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="reset-listing-filters"]')) {
        resetListingFilters();
        return;
      }

      const inspectBtn = e.target.closest('[data-action="inspect-listing"]');
      if (inspectBtn) {
        state.inspectionModelId = inspectBtn.dataset.modelId;
        switchTab('inspection');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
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
    syncBudgetUI();
    syncWeightPresetButtons();
    syncListingFilterInputs();
    renderRecommendations();
    renderListingsView();
    renderInspectionView();
    renderMaintenanceView();
    updateMapSearchLinks();
  });
})();
