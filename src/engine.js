(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DoorEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  var FRAME_BLACK = '#0c0c0d';

  // ── 엔토브 고정 치수 (mm) ── 엑셀 참조 기준
  var E = {
    topFr    : 90,   // 상단 블랙 프레임 (남마 없음)
    topFr2   : 20,   // 남마 있음: 상부2 (최상단)
    topFr1   : 20,   // 남마 있음: 상부1 (문 바로 위 구분)
    keyFr    : 120,  // 소대0개일 때 전자키측 프레임 너비
    outFr    : 30,   // 외부 아우터 프레임 (경첩측 / 소대시 모든 외부)
    mullKey  : 105,  // 소대 있을 때 전자키측 멀리언 너비
    mullStd  : 20,   // 소대 있을 때 경첩측 멀리언 너비
    btmSlv   : 20,   // 하부 실버 프레임 높이
    sideFrame: 60    // 소대 내부 알루미늄 서브프레임 (상하좌우 동일)
  };

  function rnd(seed, x, y) {
    var s = Math.sin(seed * 127.1 + x * 0.13 + y * 0.07) * 43758.5453;
    return s - Math.floor(s);
  }
  function findColor(colors, id) {
    for (var i = 0; i < colors.length; i++) if (colors[i].id === id) return colors[i];
    return colors[0];
  }
  function findModel(models, id) {
    for (var i = 0; i < models.length; i++) if (models[i].id === id) return models[i];
    return models[0];
  }
  function clamp(v, lo, hi, def) {
    v = parseInt(v, 10);
    if (!v || v < lo || v > hi) return def;
    return v;
  }

  // ═══════════════════════════════════════════
  //  메인 빌드 진입점
  // ═══════════════════════════════════════════
  function build(state, data) {
    var models  = data.models;
    var catalog = data.catalog || {};
    var M = findModel(models, state.model);

    var seriesKey = M.series;
    var modelNum  = M.id.replace(/^[A-Z]/, '');
    var colorCode = state.colorCode || '';
    var photoSrc  = (catalog[seriesKey] && catalog[seriesKey][modelNum] && catalog[seriesKey][modelNum][colorCode]) || null;

    // 판재 텍스처: color/{colorFolder}/{colorCode}.jpg
    var colorFolder = M.colorFolder || M.series;
    var panelSrc = colorCode
      ? '/ref/color/' + encodeURIComponent(colorFolder) + '/' + encodeURIComponent(colorCode) + '.jpg'
      : null;
    // 소대 전용 텍스처: 문짝용 이미지는 넓은 목재 2개로 시작하지만,
    // 소대는 폭이 좁아 넓은 목재 1개 + 얇은 목재만 보이도록 별도 크롭된 이미지 사용 (E303 등)
    var sidePanelSrc = (colorCode && M.sideColorSuffix)
      ? '/ref/color/' + encodeURIComponent(colorFolder) + '/' + encodeURIComponent(colorCode + M.sideColorSuffix) + '.jpg'
      : panelSrc;

    var result;
    if (M.series === '엔토브') {
      var handleColorCode = (M.handleColorMap && M.handleColorMap[colorCode]) || colorCode;
      var handleSrc = (handleColorCode && handleColorCode !== colorCode)
        ? '/ref/color/' + encodeURIComponent(colorFolder) + '/' + encodeURIComponent(handleColorCode) + '.jpg'
        : panelSrc;
      // 손잡이 색상 선택(2026-11-23 승훈): state.handleColor = 강판 색 코드. 비어 있으면 문과 같은 색(기존 동작)
      if (state.handleColor) {
        handleSrc = '/ref/color/' + encodeURIComponent('강판') + '/' + encodeURIComponent(state.handleColor) + '.jpg';
      }
      result = buildEntob(state, M, panelSrc, handleSrc, sidePanelSrc);
    } else if (M.series === '리젠도어') {
      result = buildRegen(state, data, M, panelSrc);
    } else if (M.series === '나인도어') {
      result = buildNine(state, data, M, panelSrc);
    } else if (M.series === '서브도어') {
      result = buildSub(state, data, M, panelSrc);
    } else {
      result = buildRoy(state, data, M, panelSrc);
    }
    var isWoodColor = (state.color === 'mahogany' || state.color === 'pitch-pine' ||
                       colorCode.indexOf('마호가니') === 0 || colorCode.indexOf('피치파인') === 0);
    var disclaimers = ['*본 이미지는 참고용으로 실 제품과는 이미지 차이가 있을 수 있습니다.'];
    if (isWoodColor) disclaimers.push('*본 제품의 내부는 목재가 아닌 강판이 사용됩니다.');
    result.disclaimers = disclaimers;
    result.totalHeight = result.height + (6 + disclaimers.length * 14 + 6);
    return result;
  }

  // ═══════════════════════════════════════════
  //  엔토브 전용 빌더 (엑셀 참조 구조)
  // ═══════════════════════════════════════════
  function buildEntob(state, M, photoSrc, handleSrc, sidePanelSrc) {
    handleSrc = handleSrc || photoSrc;
    sidePanelSrc = sidePanelSrc || photoSrc;
    var shapes = [];
    var fw = clamp(state.fw, 500, 5000, 1200);
    var fh = clamp(state.fh, 1000, 4000, 2300);
    var dw = clamp(state.dw, 200, 3000,  950);

    var VW = 400, sc = VW / fw, VH = fh * sc;

    // 경첩 우측(R) = 전자키 좌측, 경첩 좌측(L) = 전자키 우측
    var keyLeft = (state.hinge !== 'L');
    var hasL = (state.glass === 'L' || state.glass === 2);
    var hasR = (state.glass === 'R' || state.glass === 2);

    // 소대가 전자키 측에 있는지 여부
    var sideOnKey   = keyLeft ? hasL : hasR;
    var sideOnHinge = keyLeft ? hasR : hasL;

    // ── 수평 레이아웃 계산 (mm) ──
    // 반환: { leftFrW, sideLeftW, mullLeftW, sideRightW, mullRightW, rightFrW }
    var H = calcHLayout(fw, dw, sideOnKey, sideOnHinge, keyLeft);

    // ── 수직 좌표 (mm) ──
    var hasFix = state.fix === true || state.fix === 'true';
    var dh     = clamp(state.dh, 500, 3900, 0);
    var yInner, doorH, ySilver, innerH, yFix, fixH;
    if (!hasFix) {
      // 남마 없음: 상부 90mm → 문짝 → 문지방 20mm
      yFix   = 0; fixH = 0;
      yInner = E.topFr;
      doorH  = fh - E.topFr - E.btmSlv;
    } else {
      // 남마 있음: 상부2(30) → 남마 → 상부1(30) → 문(dh) → 문지방(20)
      var dhUsed = (dh >= 500 && dh < fh - 110) ? dh : Math.max(500, fh - E.topFr2 - E.topFr1 - E.btmSlv - 300);
      yFix   = E.topFr2;
      fixH   = Math.max(50, fh - E.topFr2 - E.topFr1 - dhUsed - E.btmSlv);
      yInner = yFix + fixH + E.topFr1;
      doorH  = dhUsed;
    }
    ySilver = yInner + doorH;
    innerH  = doorH;

    // ── 수평 x좌표 (mm) ── 좌→우 + 우→좌, xTotal = fw 보장
    // 소대0: doorWmm = fw-leftFr-rightFr (가로-150 자동)
    // 소대1/2: doorWmm = dw (사용자 입력, 기본 950)
    var xLFr  = 0;
    var xSL   = H.leftFrW;
    var xML   = H.leftFrW + H.sideLeftW;
    var xDL   = xML + H.mullLeftW;                // 문짝 좌측
    var xRFr  = fw - H.rightFrW;                  // 우측 외부 프레임 시작
    var xSR   = xRFr - H.sideRightW;             // 우측 소대 시작
    var xMR   = xSR - H.mullRightW;              // 우측 멀리언 끝 = 문짝 우측
    var xDR   = xMR;
    var doorWmm = xDR - xDL;                      // 소대0: fw-150 자동 / 소대有: dw
    var xTotal = fw;

    // ── 색상 ──
    var BLK = '#0c0c0d';   // 블랙 프레임
    var SLV = '#8a8c8f';   // 실버 하부

    // rect 헬퍼: mm → px
    function R(xmm, ymm, wmm, hmm, fill, stroke, sw) {
      if (wmm <= 0 || hmm <= 0) return;
      var s = { t:'rect', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, fill:fill };
      if (stroke) { s.stroke = stroke; s.sw = sw || 1; }
      shapes.push(s);
    }

    // 문짝/소대 색상 헬퍼: 색상 채우기 + 엣지 그라데이션 + 얇은 테두리
    // srcOverride: 소대 전용 텍스처(sidePanelSrc) 지정 시 사용, flip: 좌측 소대는 무늬를 좌우 반전해 멀리언 쪽에 넓은 목재가 오도록 함
    function panelColor(xmm, ymm, wmm, hmm, srcOverride, flip) {
      if (wmm <= 0 || hmm <= 0) return;
      var src = srcOverride || photoSrc;
      if (src) {
        // 이미지를 y=0 전체 높이로 배치하고 패널 영역만 클리핑:
        // 넓은 도어(너비 기준 스케일)와 좁은 소대(높이 기준 스케일)의
        // 스케일 기준이 달라 이미지 상단 검은 바 위치가 달라지는 문제 방지
        var panelShape = { t:'photo', x:xmm*sc, y:0, w:wmm*sc, h:fh*sc,
                      clipY:ymm*sc, clipH:hmm*sc, src:src };
        // 좁은 소대는 세로(높이) 기준으로 확대되어 중앙 슬라이스만 보이는데,
        // 무늬가 좌측 넓은 목재부터 시작하는 소재(E303 등)는 좌측 정렬로 그 무늬가 보이게 함
        if (M.panelAlign === 'left') panelShape.preserveAspect = 'xMinYMid slice';
        if (flip) panelShape.flipX = true;
        shapes.push(panelShape);
      } else {
        R(xmm, ymm, wmm, hmm, '#5a4a3a');
      }
      // 프레임/판재 접합부 소프트 엣지 (4면)
      var ex = xmm*sc, ey = ymm*sc, ew = wmm*sc, eh = hmm*sc, ef = 10;
      shapes.push({ t:'gradRect', x:ex,       y:ey,       w:ew, h:ef, fill:'#000000', opacity1:0.30, opacity2:0 });
      shapes.push({ t:'gradRect', x:ex,       y:ey+eh-ef, w:ew, h:ef, fill:'#000000', opacity1:0,    opacity2:0.30 });
      shapes.push({ t:'gradRect', x:ex,       y:ey,       w:ef, h:eh, fill:'#000000', opacity1:0.30, opacity2:0,    horiz:true });
      shapes.push({ t:'gradRect', x:ex+ew-ef, y:ey,       w:ef, h:eh, fill:'#000000', opacity1:0,    opacity2:0.30, horiz:true });
      // 얇은 외곽선
      R(xmm, ymm, wmm, hmm, 'none', '#000000', 0.5);
    }

    // 문짝 전용 핀조명 오버레이
    function addPinLight(xmm, ymm, wmm, hmm) {
      var px = xmm*sc, py = ymm*sc, pw = wmm*sc, ph = hmm*sc;
      shapes.push({ t:'spotlight', x:px, y:py, w:pw, h:ph,
                    cx:0.5, cy:0.10, r:0.90, midStop:0.52, brightOp:0.10, darkOp:0.08 });
      shapes.push({ t:'gradRect', x:px, y:py + ph*0.55, w:pw, h:ph*0.45,
                    fill:'#000000', opacity1:0, opacity2:0.13 });
    }

    // 소대 렌더:
    //   판재 → 외부 박스 전체 색상 (문짝과 동일 높이, 라인 일치)
    //   유리 → 외부 박스(=판재 사이즈)에서 사방 60mm 블랙, 나머지 유리
    function drawSidelight(xmm, ymm, wmm, hmm, flip) {
      if (wmm <= 0 || hmm <= 0) return;
      if (state.material === 'glass') {
        var sf = E.sideFrame;  // 60mm 사방
        var gx = xmm + sf, gy = ymm + sf;
        var gw = wmm - sf * 2, gh = hmm - sf * 2;
        if (gw > 0 && gh > 0) {
          R(gx, gy, gw, gh, 'glass');
          R(gx, gy, gw, gh, 'none', '#000000', 1.5);
        }
        R(xmm, ymm, wmm, hmm, 'none', '#000000', 1.5);
      } else {
        panelColor(xmm, ymm, wmm, hmm, sidePanelSrc, flip);
      }
    }

    // ── 1. 전체 배경 (블랙) ──
    R(0, 0, xTotal, fh, BLK);

    // ── 1a. 프레임 부재 – 알루미늄 그라디언트 ──
    // 좌·우 기둥: 전체 높이 연속 (끊김 없음)
    if (H.leftFrW  > 0) R(0,    0, H.leftFrW,  fh, 'almV');
    if (H.rightFrW > 0) R(xRFr, 0, H.rightFrW, fh, 'almV');
    // 상부 수평 프레임: 기둥 사이에 들어가는 구조 (기둥 위로 덮지 않음)
    if (!hasFix) {
      R(H.leftFrW, 0, xRFr - H.leftFrW, yInner, 'almH');
    } else {
      R(H.leftFrW, 0, xRFr - H.leftFrW, E.topFr2, 'almH');
      R(H.leftFrW, yInner - E.topFr1, xRFr - H.leftFrW, E.topFr1, 'almH');
    }

    // ── 1b. 남마 패널 ── (상부2↔남마↔상부1 경계는 BLK 배경)
    if (hasFix && fixH > 0) {
      var txX = H.leftFrW, txW = xRFr - H.leftFrW;
      if (state.fixMat === 'glass') {
        var sf = E.sideFrame;
        var gx = txX+sf, gy = yFix+sf, gw = txW-sf*2, gh = fixH-sf*2;
        if (gw > 0 && gh > 0) {
          R(gx, gy, gw, gh, 'glass');
          R(gx, gy, gw, gh, 'none', '#000000', 1.5);
        }
        R(txX, yFix, txW, fixH, 'none', '#000000', 1.5);
      } else {
        panelColor(txX, yFix, txW, fixH);
      }
    }

    // ── 2. 문짝 ── 넓은 목재로 시작하는 소재(E303 등)는 전자키/손잡이가 우측일 때
    // 무늬를 좌우 반전해 넓은 목재가 항상 손잡이 쪽에 오도록 함
    var doorFlip = (M.panelAlign === 'left') && !keyLeft;
    panelColor(xDL, yInner, doorWmm, doorH, null, doorFlip);
    addPinLight(xDL, yInner, doorWmm, doorH);

    // ── 3. 좌측 소대 ── (멀리언이 우측에 있으므로 무늬를 반전해 넓은 목재가 멀리언 쪽에 오도록 함)
    if (H.sideLeftW > 0) {
      drawSidelight(xSL, yInner, H.sideLeftW, innerH, true);
    }

    // ── 4. 우측 소대 ── (멀리언이 좌측에 있으므로 반전 없이 넓은 목재가 자연스럽게 멀리언 쪽에 옴)
    if (H.sideRightW > 0) {
      drawSidelight(xSR, yInner, H.sideRightW, innerH, false);
    }

    // ── 9. 멀리언 (프레임 세로대) ──
    if (H.mullLeftW > 0)  R(xML,  yInner, H.mullLeftW,  innerH, 'almV');
    if (H.mullRightW > 0) R(xMR,  yInner, H.mullRightW, innerH, 'almV');

    // ── 9b. 조인트 심 라인 ──
    function seamH(x1mm, x2mm, ymm) {
      if (x2mm <= x1mm) return;
      var y = ymm * sc;
      shapes.push({ t:'line', x1:x1mm*sc, y1:y,     x2:x2mm*sc, y2:y,     stroke:'#000000', sw:1.8, opacity:0.95 });
      shapes.push({ t:'line', x1:x1mm*sc, y1:y+1.5, x2:x2mm*sc, y2:y+1.5, stroke:'#30303e', sw:0.7, opacity:0.50 });
    }
    function seamV(xmm, y1mm, y2mm) {
      if (y2mm <= y1mm) return;
      var x = xmm * sc;
      shapes.push({ t:'line', x1:x,     y1:y1mm*sc, x2:x,     y2:y2mm*sc, stroke:'#000000', sw:1.8, opacity:0.95 });
      shapes.push({ t:'line', x1:x+1.5, y1:y1mm*sc, x2:x+1.5, y2:y2mm*sc, stroke:'#30303e', sw:0.7, opacity:0.50 });
    }
    function seamD(x1mm, y1mm, x2mm, y2mm) {
      shapes.push({ t:'line', x1:x1mm*sc, y1:y1mm*sc, x2:x2mm*sc, y2:y2mm*sc, stroke:'#000000', sw:1.8, opacity:0.95 });
      shapes.push({ t:'line', x1:x1mm*sc+1, y1:y1mm*sc+1, x2:x2mm*sc+1, y2:y2mm*sc+1, stroke:'#30303e', sw:0.7, opacity:0.50 });
    }

    // ① 상부 프레임 ↔ 기둥 (프레임 끝단이 기둥 내면에 맞닿음, 기둥은 연속)
    if (H.leftFrW  > 0) seamV(H.leftFrW, 0, yInner);
    if (H.rightFrW > 0) seamV(xRFr,      0, yInner);
    seamH(H.leftFrW, xRFr, yInner);   // 상부 프레임 하단선 (기둥 사이 구간만)

    // ② 상부 프레임 ↔ 멀리언 T자 접합
    if (H.mullLeftW  > 0) { seamV(xML, yInner, yInner+5); seamV(xDL, yInner, yInner+5); }
    if (H.mullRightW > 0) { seamV(xMR, yInner, yInner+5); seamV(xSR, yInner, yInner+5); }

    // ③ 하부 실버 실 ↔ 기둥/멀리언 (실 끝단이 기둥 내면에 맞닿음, 기둥은 연속)
    seamH(H.leftFrW, xRFr, ySilver);
    seamV(H.leftFrW, ySilver, ySilver + E.btmSlv);
    seamV(xRFr,      ySilver, ySilver + E.btmSlv);
    if (H.mullLeftW  > 0) { seamV(xML, ySilver-5, ySilver); seamV(xDL, ySilver-5, ySilver); }
    if (H.mullRightW > 0) { seamV(xMR, ySilver-5, ySilver); seamV(xSR, ySilver-5, ySilver); }

    // ④ 소대 서브프레임 45도 마이터 접합
    var sf = E.sideFrame;
    if (H.sideLeftW > sf*2 && state.material === 'glass') {
      // 직선 구간 (코너 제외)
      seamH(xSL+sf, xML-sf, yInner+sf);  seamH(xSL+sf, xML-sf, ySilver-sf);
      seamV(xSL+sf, yInner+sf, ySilver-sf);  seamV(xML-sf, yInner+sf, ySilver-sf);
      // 45도 마이터 코너
      seamD(xSL,    yInner,     xSL+sf, yInner+sf);
      seamD(xML-sf, yInner+sf,  xML,    yInner);
      seamD(xSL,    ySilver,    xSL+sf, ySilver-sf);
      seamD(xML-sf, ySilver-sf, xML,    ySilver);
    }
    if (H.sideRightW > sf*2 && state.material === 'glass') {
      seamH(xSR+sf, xRFr-sf, yInner+sf);  seamH(xSR+sf, xRFr-sf, ySilver-sf);
      seamV(xSR+sf, yInner+sf, ySilver-sf);  seamV(xRFr-sf, yInner+sf, ySilver-sf);
      seamD(xSR,     yInner,     xSR+sf,  yInner+sf);
      seamD(xRFr-sf, yInner+sf,  xRFr,    yInner);
      seamD(xSR,     ySilver,    xSR+sf,  ySilver-sf);
      seamD(xRFr-sf, ySilver-sf, xRFr,    ySilver);
    }

    // ⑤ 남마(픽스 패널) 상하 프레임 접합
    if (hasFix && fixH > 0) {
      seamH(H.leftFrW, xRFr, E.topFr2);
      seamH(H.leftFrW, xRFr, yInner - E.topFr1);
    }

    // ── 9c. 스텐 밴드 (E305 블랙스텐 / E306 실버스텐) ──
    // 문짝 판재·소대 판재 영역에만, 멀리언·외부프레임 제외
    if (M.stenFrom > 0 && M.stenTo > M.stenFrom) {
      var stenTopAbs = ySilver - M.stenTo;
      var stenBotAbs = ySilver - M.stenFrom;
      var stenBandH  = M.stenTo - M.stenFrom;
      var stenSrc = M.stenSrc || (M.stenDS
        ? '/ref/color/' + encodeURIComponent(M.colorFolder || '강판') + '/DS.jpg'
        : null);
      if (stenTopAbs >= yInner && stenBotAbs <= ySilver) {
        function drawStenBand(x1, x2) {
          var bw = x2 - x1;
          if (bw <= 0) return;
          if (stenSrc) {
            shapes.push({ t:'photo', x:x1*sc, y:stenTopAbs*sc, w:bw*sc, h:stenBandH*sc,
                          clipY:stenTopAbs*sc, clipH:stenBandH*sc, src:stenSrc,
                          rotate: M.stenDS ? 90 : 0 });
          } else {
            R(x1, stenTopAbs, bw, stenBandH, M.stenColor || '#1a1a1e');
          }
          var gx = x1 * sc, gw = bw * sc, gfade = 12 * sc;
          var gTop = stenTopAbs * sc, gBot = stenBotAbs * sc;
          shapes.push({ t:'gradRect', x:gx, y:gTop-gfade, w:gw, h:gfade, fill:'#000000', opacity1:0,    opacity2:0.14 });
          shapes.push({ t:'gradRect', x:gx, y:gTop,       w:gw, h:gfade, fill:'#000000', opacity1:0.14, opacity2:0    });
          shapes.push({ t:'gradRect', x:gx, y:gBot-gfade, w:gw, h:gfade, fill:'#000000', opacity1:0,    opacity2:0.14 });
          shapes.push({ t:'gradRect', x:gx, y:gBot,       w:gw, h:gfade, fill:'#000000', opacity1:0.14, opacity2:0    });
        }
        drawStenBand(xDL, xDR);                                                          // 문짝
        if (H.sideLeftW  > 0 && state.material !== 'glass') drawStenBand(xSL, xML);  // 좌측 소대 (판재만)
        if (H.sideRightW > 0 && state.material !== 'glass') drawStenBand(xSR, xRFr); // 우측 소대 (판재만)
      }
    }

    // ── 10. 하부 실버 프레임 ──
    R(H.leftFrW, ySilver, xRFr - H.leftFrW, E.btmSlv, SLV);
    R(H.leftFrW, ySilver, xRFr - H.leftFrW, E.btmSlv, 'none', '#000000', 1.5);

    // ── 11. 경첩 ──
    // 경첩 R(keyLeft=true): 문짝 우측 끝(xDR) 기준 / L: 좌측 끝(xDL)
    var hingeEdge = keyLeft ? xDR : xDL;  // 문짝 판재 끝 좌표
    var hW = 22;   // 경첩 너비 mm
    var hH = 150;  // 경첩 높이 mm
    var hX = hingeEdge - hW / 2;
    // 위에서 150mm, 400mm / 아래에서 250mm (프레임 기준)
    [yInner + 150, yInner + 400, ySilver - 250 - hH].forEach(function(hY) {
      shapes.push({ t:'image', x:hX*sc, y:hY*sc, w:hW*sc, h:hH*sc,
                    href:'/ref/hinge/%EA%B2%BD%EC%B2%A9.jpg' });
      shapes.push({ t:'rect', x:hX*sc, y:hY*sc, w:hW*sc, h:hH*sc, fill:'#1a1a1a', opacity:0.70 });
    });

    // ── 12. 전자키 ──
    // 키가 들어가는 프레임/멀리언 x좌표(mm)와 너비(mm)를 직접 계산
    var keyFrX, keyFrW;
    if (keyLeft) {
      keyFrW = H.mullLeftW > 0 ? H.mullLeftW : H.leftFrW;
      keyFrX = H.mullLeftW > 0 ? xML : xLFr;
    } else {
      keyFrW = H.mullRightW > 0 ? H.mullRightW : H.rightFrW;
      keyFrX = H.mullRightW > 0 ? xMR : xRFr;
    }
    pushEntobKey(shapes, sc, keyFrX, keyFrW, keyLeft, xDL, xDR, yInner, doorH, fh);

    // ── 13. 손잡이 ──
    // 개폐방향 끝에서 80mm 안쪽, 동일 색상 판재 + 돌출 3D 효과
    var hdW = 40;   // 손잡이 너비 mm
    var hdH = Math.min(clamp(state.handleMM, 200, 3000, 1700), doorH * 0.95);
    var hdX = keyLeft ? (xDL + 120) : (xDR - 120 - hdW);
    // 1200 이하: 하단 1000mm 지점이 센터 / 초과: 하단 200mm 고정
    var hdY = hdH <= 1200
      ? yInner + doorH - 1000 - hdH / 2
      : yInner + doorH - 200 - hdH;
    var hxPx = hdX*sc, hyPx = hdY*sc, hwPx = hdW*sc, hhPx = hdH*sc;

    // 60mm 돌출 기준 깊이 계산
    var depthPx = Math.round(60 * sc);       // ~18px
    var sFade   = Math.round(depthPx * 1.8); // 드롭섀도 퍼짐
    var sideW   = Math.max(3, Math.round(depthPx * 0.20)); // 측면 깊이면 두께

    // 1a) 측면 드롭섀도 (도어 패널 위)
    if (keyLeft) {
      shapes.push({ t:'gradRect', x:hxPx-sFade, y:hyPx, w:sFade, h:hhPx+sideW,
                    fill:'#000000', opacity1:0, opacity2:0.12, horiz:true });
    } else {
      shapes.push({ t:'gradRect', x:hxPx+hwPx, y:hyPx, w:sFade, h:hhPx+sideW,
                    fill:'#000000', opacity1:0.12, opacity2:0, horiz:true });
    }
    // 1b) 하단 드롭섀도
    shapes.push({ t:'gradRect', x:hxPx, y:hyPx+hhPx, w:hwPx, h:Math.round(sFade*0.7),
                  fill:'#000000', opacity1:0.40, opacity2:0 });

    // 2) 패널 색상 (손잡이 전용 이미지가 있으면 handleSrc 사용)
    // handleColorMap이 있으면 항상 별도 렌더 (303 파일 + 좌측 10px 오프셋)
    var useOwnHandle = handleSrc && (handleSrc !== photoSrc || M.handleColorMap);
    if (useOwnHandle) {
      var vPad = Math.round(hhPx * 0.10);
      var imgOff = 10; // 이미지 좌측 10px 지점부터 표시
      shapes.push({ t:'photo', x:hxPx - imgOff, y:hyPx-vPad, w:hwPx + imgOff, h:hhPx+vPad*2,
                    clipX:hxPx, clipW:hwPx, clipY:hyPx, clipH:hhPx, src:handleSrc,
                    preserveAspect:'xMinYMid slice' });
    } else if (handleSrc) {
      // 판재와 같은 이미지: 판재 좌표계로 렌더해 결 연속성 유지
      shapes.push({ t:'photo', x:xDL*sc, y:0, w:doorWmm*sc, h:fh*sc,
                    clipX:hxPx, clipW:hwPx, clipY:hyPx, clipH:hhPx, src:handleSrc });
    } else {
      shapes.push({ t:'rect', x:hxPx, y:hyPx, w:hwPx, h:hhPx, fill:'#5a4a3a' });
    }

    // 3) 측면·하단 깊이면 (어두운 단면 — 돌출 두께감)
    if (keyLeft) {
      shapes.push({ t:'rect', x:hxPx-sideW, y:hyPx, w:sideW, h:hhPx, fill:'#0a0a0a', opacity:0.25 });
    } else {
      shapes.push({ t:'rect', x:hxPx+hwPx, y:hyPx, w:sideW, h:hhPx, fill:'#0a0a0a', opacity:0.25 });
    }
    shapes.push({ t:'rect', x:hxPx, y:hyPx+hhPx, w:hwPx, h:sideW, fill:'#0a0a0a', opacity:0.20 });

    // 4) 테두리: 좌우 2px, 상하 2px, 순수 블랙
    shapes.push({ t:'rect', x:hxPx,           y:hyPx,           w:hwPx, h:2.0, fill:'#000000' });
    shapes.push({ t:'rect', x:hxPx,           y:hyPx+hhPx-2.0, w:hwPx, h:2.0, fill:'#000000' });
    shapes.push({ t:'rect', x:hxPx,           y:hyPx,           w:1.0,  h:hhPx, fill:'#000000' });
    shapes.push({ t:'rect', x:hxPx+hwPx-1.0, y:hyPx,           w:1.0,  h:hhPx, fill:'#000000' });

    // 브라켓은 손잡이 뒤에 있어 보이지 않으므로 별도 렌더 없음

    // ── 14. 외곽 테두리 ──
    shapes.push({ t:'rect', x:0, y:0, w:VW, h:VH, fill:'none', stroke:'#000000', sw:1.5 });

    return {
      width: VW, height: VH, shapes: shapes,
      meta: {
        doorW: Math.round(doorWmm), doorH: Math.round(doorH),
        frameW: Math.round(fw), frameH: Math.round(fh),
        sideW: Math.round(Math.max(H.sideLeftW, H.sideRightW)),
        nSide: (H.sideLeftW > 0 ? 1 : 0) + (H.sideRightW > 0 ? 1 : 0),
        fixMM: Math.round(fixH)
      }
    };
  }

  // 수평 레이아웃 계산 (엑셀 참조 기준)
  function calcHLayout(fw, dw, sideOnKey, sideOnHinge, keyLeft) {
    var H = { leftFrW:0, sideLeftW:0, mullLeftW:0, mullRightW:0, sideRightW:0, rightFrW:0 };

    if (!sideOnKey && !sideOnHinge) {
      // 소대0개: 전자키측=120mm, 경첩측=30mm, 기둥없음
      H.leftFrW  = keyLeft ? E.keyFr : E.outFr;
      H.rightFrW = keyLeft ? E.outFr : E.keyFr;

    } else if (sideOnKey && !sideOnHinge) {
      // 소대1개(전자키측): 양 외곽=30mm, 전자키 멀리언=105mm (방향 무관)
      var sw = Math.max(50, fw - E.outFr - E.mullKey - dw - E.outFr);
      H.leftFrW = E.outFr; H.rightFrW = E.outFr;
      if (keyLeft) {
        H.sideLeftW  = sw; H.mullLeftW  = E.mullKey;
      } else {
        H.sideRightW = sw; H.mullRightW = E.mullKey;
      }

    } else if (!sideOnKey && sideOnHinge) {
      // 소대1개(경첩측): 전자키 외곽=120mm, 경첩 외곽=30mm, 경첩 멀리언=30mm
      var sw2 = Math.max(50, fw - E.keyFr - dw - E.mullStd - E.outFr);
      if (keyLeft) {
        // 전자키 좌(120mm), 소대 우
        H.leftFrW = E.keyFr;
        H.mullRightW = E.mullStd; H.sideRightW = sw2; H.rightFrW = E.outFr;
      } else {
        // 전자키 우(120mm), 소대 좌
        H.rightFrW = E.keyFr;
        H.mullLeftW = E.mullStd; H.sideLeftW = sw2; H.leftFrW = E.outFr;
      }

    } else {
      // 소대2개: 양 외곽=30mm, 전자키 멀리언=105mm, 경첩 멀리언=30mm
      var lMull = keyLeft ? E.mullKey : E.mullStd;
      var rMull = keyLeft ? E.mullStd : E.mullKey;
      var sideTot = Math.max(100, fw - E.outFr - lMull - dw - rMull - E.outFr);
      H.leftFrW   = E.outFr;
      H.sideLeftW  = Math.floor(sideTot / 2);
      H.mullLeftW  = lMull;
      H.mullRightW = rMull;
      H.sideRightW = sideTot - Math.floor(sideTot / 2);
      H.rightFrW  = E.outFr;
    }

    return H;
  }

  // 전자키 렌더 (mm 좌표계)
  function pushEntobKey(shapes, sc, keyFrX, keyFrW, keyLeft, xDL, xDR, yDoor, doorH, fh) {
    // 매립키 이미지: 프레임 중앙, 하부 1000mm 기준 센터
    var kW = Math.min(keyFrW * 0.55, 55) + 20;  // 프레임 55% 이하, 최대 55mm + 좌우 10mm
    var kH = kW * 4.95;                          // ~1:5.5 비율 × 0.9 (상하 10% 축소)
    var kX = keyFrX + (keyFrW - kW) / 2;
    var kY = fh - E.btmSlv - 1000 - kH / 2;

    shapes.push({
      t: 'image',
      x: kX * sc, y: kY * sc, w: kW * sc, h: kH * sc,
      href: '/ref/digitalkey/%EB%A7%A4%EB%A6%BD%ED%82%A4.jpg'
    });
  }

  // ═══════════════════════════════════════════
  //  로이도어 디자인 포인트 렌더러
  // ═══════════════════════════════════════════
  function pushRoyDesign(design, d, shapes, sc,
      xDL, xDR, yInner, ySilver, doorH, doorWmm, keyLeft, panelSrc, fh, BLK, SLV) {

    if (!design || design === 'plain') return;

    function R(xmm, ymm, wmm, hmm, fill, stroke, sw, opacity) {
      if (wmm <= 0 || hmm <= 0) return;
      var s = { t:'rect', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, fill:fill };
      if (stroke)  { s.stroke = stroke; s.sw = sw || 1; }
      if (opacity != null) s.opacity = opacity;
      shapes.push(s);
    }
    function lineV(xmm, y1mm, y2mm, stroke, sw, op) {
      var x = xmm * sc;
      shapes.push({ t:'line', x1:x, y1:y1mm*sc, x2:x, y2:y2mm*sc, stroke:stroke, sw:sw, opacity:op == null ? 1 : op });
    }
    function lineH(x1mm, x2mm, ymm, stroke, sw, op) {
      var y = ymm * sc;
      shapes.push({ t:'line', x1:x1mm*sc, y1:y, x2:x2mm*sc, y2:y, stroke:stroke, sw:sw, opacity:op == null ? 1 : op });
    }
    function seamH(x1mm, x2mm, ymm) {
      lineH(x1mm, x2mm, ymm, '#000000', 1.8, 0.95);
      lineH(x1mm, x2mm, ymm + 1.5 / sc, '#30303e', 0.7, 0.50);
    }
    function seamV(xmm, y1mm, y2mm) {
      lineV(xmm,            y1mm, y2mm, '#000000', 1.8, 0.95);
      lineV(xmm + 1.5 / sc, y1mm, y2mm, '#30303e', 0.7, 0.50);
    }
    function protrudeBox(x, y, w, h, pt) {
      if (pt <= 0) return;
      R(x+w,               y, pt*0.45, h, BLK, null, null, 0.32);
      R(x+w + pt*0.45,     y, pt*0.35, h, BLK, null, null, 0.16);
      R(x+w + pt*0.80,     y, pt*0.20, h, BLK, null, null, 0.07);
      R(x,   y+h,          w, pt*0.45, BLK, null, null, 0.28);
      R(x,   y+h + pt*0.45, w, pt*0.35, BLK, null, null, 0.13);
      R(x,   y+h + pt*0.80, w, pt*0.20, BLK, null, null, 0.05);
      lineV(x,   y, y+h, '#c0c4c8', 0.8, 0.30);
      lineH(x, x+w, y,   '#c0c4c8', 0.8, 0.30);
    }

    // ── squares: 유리/펀치 사각 N개 (L103: 중앙 유리, L126: 스텐 컬럼 다크펀치) ──
    if (design === 'squares') {
      var count     = d.count     || 5;
      var sqSize    = d.size      || 100;
      var isGlass   = d.glass !== false;  // 기본 true (유리)
      var side      = d.side;             // 'L'|'R' — 컬럼 모드 시 지정
      var colW      = d.colW      || 0;
      var stainless = d.stainless || false;

      var sqCenterX; // 사각 수평 중심 (mm)

      if (side && colW > 0) {
        // 컬럼 모드 (L126): 지정 측에 세로 기둥 + 사각
        var colX = (side === 'R') ? (xDR - colW) : xDL;
        sqCenterX = colX + colW / 2;
        if (stainless) {
          R(colX, yInner, colW, doorH, '#9ca0a4');
          R(colX + colW * 0.12, yInner, colW * 0.28, doorH, '#b8bcbf', null, null, 0.5);
        } else {
          R(colX, yInner, colW, doorH, BLK);
        }
        seamV(side === 'R' ? colX : colX + colW, yInner, ySilver);
      } else {
        // 중앙 모드 (L103): 컬럼 없이 도어 가로 중앙
        sqCenterX = xDL + doorWmm / 2;
      }

      var sqX       = sqCenterX - sqSize / 2;
      var topM      = (d.topMargin  !== undefined) ? d.topMargin  : 250;
      var botM      = (d.botMargin  !== undefined) ? d.botMargin  : 250;
      var availH    = doorH - topM - botM;
      var spacing   = count > 1 ? (availH - sqSize * count) / (count - 1) : 0;
      var sqPT      = d.protrude || 0;

      for (var i = 0; i < count; i++) {
        var sqY = yInner + topM + i * (sqSize + spacing);
        protrudeBox(sqX, sqY, sqSize, sqSize, sqPT);
        if (isGlass) {
          var fw2 = sqSize * 0.12;  // 내부 프레임 두께
          R(sqX, sqY, sqSize, sqSize, BLK);
          R(sqX + fw2, sqY + fw2, sqSize - fw2 * 2, sqSize - fw2 * 2, 'glass');
        } else {
          R(sqX, sqY, sqSize, sqSize, BLK);
          var inset = sqSize * 0.14;
          R(sqX + inset, sqY + inset, sqSize - inset * 2, sqSize - inset * 2, '#1c1c24');
        }
        R(sqX, sqY, sqSize, sqSize, 'none', '#000', 1.2);
      }
    }

    // ── hingecol: 경첩쪽 판재 + 10mm알미늄 + DS컬럼(유리) + 10mm알미늄 (L126) ──
    if (design === 'hingecol') {
      var hcHP  = d.hingePanel || 200;
      var hcSW  = d.sepW       || 10;
      var hcDW  = d.dsW        || 150;
      var hcSqN = d.sqCount    || 5;
      var hcSqS = d.sqSize     || 100;
      var hcTM  = d.sqTopM     || 250;
      var hcBM  = d.sqBotM     || 250;
      var hcFrC = '#0e0e12';
      var hcDsSrc = d.dsSrc || '/ref/color/%EA%B0%95%ED%8C%90/DS.jpg';

      // 경첩 방향 기준 위치 계산
      var dsX   = keyLeft ? (xDR - hcHP - hcSW - hcDW) : (xDL + hcHP + hcSW);
      var sep1X = keyLeft ? (xDR - hcHP - hcSW)         : (xDL + hcHP);
      var sep2X = keyLeft ? (dsX - hcSW)                 : (dsX + hcDW);

      // 첫번째 10mm 알미늄 (경첩 판재 | DS 구분)
      R(sep1X, yInner, hcSW, doorH, hcFrC);

      // DS 판재
      shapes.push({ t:'photo', x:dsX*sc, y:yInner*sc, w:hcDW*sc, h:doorH*sc, src:hcDsSrc });

      // 두번째 10mm 알미늄 (DS | 키쪽 판재 구분)
      R(sep2X, yInner, hcSW, doorH, hcFrC);

      // DS 내부 유리 사각 (L103과 동일, DS 중앙 정렬)
      var hcPT    = d.protrude || 0;
      var hcSqX   = dsX + (hcDW - hcSqS) / 2;
      var hcAvail = doorH - hcTM - hcBM;
      var hcSpacing = hcSqN > 1 ? (hcAvail - hcSqS * hcSqN) / (hcSqN - 1) : 0;
      var hcFw    = hcSqS * 0.12;
      for (var hci = 0; hci < hcSqN; hci++) {
        var hcSqY = yInner + hcTM + hci * (hcSqS + hcSpacing);
        protrudeBox(hcSqX, hcSqY, hcSqS, hcSqS, hcPT);
        R(hcSqX,        hcSqY,        hcSqS,          hcSqS,          BLK);
        R(hcSqX + hcFw, hcSqY + hcFw, hcSqS - hcFw*2, hcSqS - hcFw*2, 'glass');
        R(hcSqX,        hcSqY,        hcSqS,          hcSqS,          'none', '#000', 1.2);
      }
    }

    // ── vmoldings: 세로 몰딩 N개, 색상 + 돌출 효과 (L106) ──
    if (design === 'vmoldings') {
      var count2   = d.count   || 5;
      var mw       = d.width   || 40;   // 몰딩 너비 mm
      var mg       = d.gap     || 40;   // 간격 mm
      var fw1      = d.frameW  || 3;    // 좌우 블랙 프레임 mm
      var fh1      = d.frameH  || 2;    // 상하 블랙 프레임 mm
      var colors   = d.colors  || [];
      var protrude = d.protrude || 0;   // 돌출 깊이 mm (그림자 길이 기준)

      var totalW  = count2 * mw + (count2 - 1) * mg;
      var startX2 = xDL + (doorWmm - totalW) / 2;
      var innerH  = doorH - fh1 * 2;
      var innerY  = yInner + fh1;

      for (var i = 0; i < count2; i++) {
        var mx      = startX2 + i * (mw + mg);
        var innerX2 = mx + fw1;
        var innerW2 = mw - fw1 * 2;
        var color   = (colors[i] !== undefined) ? colors[i] : 'stainless';

        // ① 돌출 캐스트 섀도: 몰딩 우측 도어 면에 3단 페이드 그림자
        if (protrude > 0) {
          R(mx + mw,                yInner, protrude * 0.45, doorH, BLK, null, null, 0.32);
          R(mx + mw + protrude*0.45, yInner, protrude * 0.35, doorH, BLK, null, null, 0.16);
          R(mx + mw + protrude*0.80, yInner, protrude * 0.20, doorH, BLK, null, null, 0.07);
        }

        // 블랙 알미늄 프레임 색: BLK보다 밝아 배경과 구분
        var frC = '#0e0e12';  // 블랙 알미늄 (순수 블랙에 가깝되 배경과 구분)

        // ② 몰딩 프레임 + 내부 색상
        if (color === 'panel') {
          R(mx,             yInner,        fw1, doorH, frC);   // 좌 3mm 알미늄
          R(mx + mw - fw1,  yInner,        fw1, doorH, frC);   // 우 3mm 알미늄
          R(mx,             yInner,        mw,  fh1,   frC);   // 상 알미늄
          R(mx,             ySilver - fh1, mw,  fh1,   frC);   // 하 알미늄
        } else if (color === 'ds') {
          R(mx,             yInner,        fw1, doorH, frC);   // 좌 알미늄
          R(mx + mw - fw1,  yInner,        fw1, doorH, frC);   // 우 알미늄
          R(mx,             yInner,        mw,  fh1,   frC);   // 상 알미늄
          R(mx,             ySilver - fh1, mw,  fh1,   frC);   // 하 알미늄
          shapes.push({ t:'photo', x:innerX2*sc, y:innerY*sc, w:innerW2*sc, h:innerH*sc,
                        src:'/ref/color/%EA%B0%95%ED%8C%90/DS.jpg' });
        } else {
          var fillColor = (color === 'stainless') ? '#8a8e92' : color;
          R(mx,             yInner,        fw1, doorH, frC);   // 좌 3mm 알미늄
          R(mx + mw - fw1,  yInner,        fw1, doorH, frC);   // 우 3mm 알미늄
          R(mx,             yInner,        mw,  fh1,   frC);   // 상 알미늄
          R(mx,             ySilver - fh1, mw,  fh1,   frC);   // 하 알미늄
          R(innerX2, innerY, innerW2, innerH, fillColor);      // 내부 색
          if (color === 'stainless') {
            R(innerX2 + innerW2 * 0.18, innerY, innerW2 * 0.28, innerH, '#c0c4c8', null, null, 0.45);
          }
        }

        // ③ 돌출 에지 하이라이트 (좌측 코너 미세 반사)
        if (protrude > 0) {
          lineV(mx, yInner, ySilver, '#38383e', 1.2, 0.55);
        }
      }
    }

    // ── vgrooves: N개 세로 홈 라인 (기타 모델용 예비) ──
    if (design === 'vgrooves') {
      var count  = d.count  || 4;
      var x1F   = d.x1Frac || 0.35;
      var x2F   = d.x2Frac || 0.65;
      var gTop  = yInner + doorH * 0.04;
      var gBot  = ySilver - doorH * 0.04;
      var startX = xDL + doorWmm * x1F;
      var endX   = xDL + doorWmm * x2F;
      var step   = count > 1 ? (endX - startX) / (count - 1) : 0;
      for (var i = 0; i < count; i++) {
        var lx = startX + step * i;
        lineV(lx,          gTop, gBot, '#000000', 3.5, 0.80);
        lineV(lx + 2/sc,   gTop, gBot, '#ffffff', 1.0, 0.10);
      }
    }

    // ── vstrips: 교대 세로 패널 (L111, L113, L115, L129) ──
    if (design === 'vstrips') {
      var count   = d.count   || 6;
      var gapW    = d.gapW    || 8;
      var altDark = d.altDark || false;
      var totalGap = gapW * (count - 1);
      var panelW  = (doorWmm - totalGap) / count;
      for (var i = 0; i < count; i++) {
        var px = xDL + (panelW + gapW) * i;
        if (altDark && (i % 2 === 0)) {
          R(px, yInner, panelW, doorH, '#18181c', null, null, 0.88);
        }
        if (i < count - 1) {
          R(px + panelW, yInner, gapW, doorH, BLK);
        }
      }
    }

    // ── splitstrips: 경첩쪽 + 키쪽 양측에서 세로 몰딩 (L111) ──
    if (design === 'splitstrips') {
      var ssW   = d.mw           || 40;  // 몰딩 너비 mm
      var ssG   = d.gw           || 40;  // 간격 mm
      var ssHI  = d.hingeInitGap || 40;  // 경첩 초기 간격 mm
      var ssHS  = d.hingeStop    || 300; // 경첩쪽 종료 임계값
      var ssKS  = d.keyStop      || 50;  // 키쪽 종료 임계값
      var ssFW  = d.frameW       || 8;   // 좌우 블랙 알루미늄 프레임 mm
      var ssFH  = d.frameH       || 2;   // 상하 블랙 알루미늄 프레임 mm
      var ssPT  = d.protrude     || 0;   // 돌출 깊이 mm
      var ssFrC = '#0e0e12';             // 블랙 알루미늄 색

      var ssH = [];
      for (var ssP = ssHI; (doorWmm - (ssP + ssW)) > ssHS; ssP += ssW + ssG) {
        ssH.push([ssP, ssP + ssW]);
      }

      function ssAbs(lo) {
        return keyLeft ? (xDR - lo - ssW) : (xDL + lo);
      }

      var ssMoldSrc = d.moldSrc || '/ref/color/%EA%B0%95%ED%8C%90/MB.jpg';
      var ssInnerY  = yInner + ssFH;
      var ssInnerH  = doorH - ssFH * 2;
      var ssInnerW  = ssW - ssFW * 2;

      function ssRenderMold(absX) {
        if (ssPT > 0) {
          R(absX + ssW,       yInner, 17, doorH, BLK, null, null, 0.70);
          R(absX + ssW + 17,  yInner, 23, doorH, BLK, null, null, 0.35);
          R(absX + ssW + 40,  yInner, 33, doorH, BLK, null, null, 0.14);
          lineV(absX, yInner, ySilver, '#c8cace', 0.8, 0.25);
        }
        // 좌우 프레임
        R(absX,              yInner, ssFW, doorH, ssFrC);
        R(absX + ssW - ssFW, yInner, ssFW, doorH, ssFrC);
        // 상하 프레임
        R(absX, yInner,          ssW, ssFH, ssFrC);
        R(absX, ySilver - ssFH,  ssW, ssFH, ssFrC);
        // 내부 몰딩 텍스처
        shapes.push({ t:'photo', x:(absX + ssFW)*sc, y:ssInnerY*sc, w:ssInnerW*sc, h:ssInnerH*sc, src:ssMoldSrc });
      }

      // 경첩쪽 몰딩 렌더 (베이스 색상이 갭에 보임, 키쪽은 소대에 렌더)
      for (var ssI = 0; ssI < ssH.length; ssI++) {
        ssRenderMold(ssAbs(ssH[ssI][0]));
      }
    }

    // ── threecol: 경첩쪽 베이스영역 + 균등 몰딩 6개 (L113) ──
    // 주색상: 키쪽 + 소대 + 남마 / 베이스: 경첩쪽 큰 영역 / 몰딩: 베이스 위 20mm 몰딩
    if (design === 'threecol') {
      var tcBAW  = d.baseAreaW  || 700;
      var tcMW   = d.moldW      || 20;
      var tcMCnt = d.moldCount  || 6;
      var tcFW   = d.frameW     || 8;
      var tcFH   = d.frameH     || 2;
      var tcMFW  = d.moldFrameW || 5;
      var tcPT   = d.protrude   || 0;
      var tcFrC  = '#0e0e12';
      var tcBaseSrc = d.baseSrc || panelSrc;
      var tcMoldSrc = d.moldSrc || panelSrc;

      var baX = keyLeft ? (xDR - tcBAW) : xDL;

      // 베이스 색상으로 영역 채우기
      shapes.push({ t:'photo',
        x: baX*sc, y: (yInner+tcFH)*sc,
        w: tcBAW*sc, h: (doorH-tcFH*2)*sc,
        src: tcBaseSrc });

      // Level 1: 베이스 영역이 주색상 패널 위로 tcPT만큼 돌출
      if (tcPT > 0) {
        if (keyLeft) {
          R(baX - tcPT*0.45, yInner, tcPT*0.45, doorH, BLK, null, null, 0.32);
          R(baX - tcPT*0.80, yInner, tcPT*0.35, doorH, BLK, null, null, 0.16);
          R(baX - tcPT,      yInner, tcPT*0.20, doorH, BLK, null, null, 0.07);
          lineV(baX + tcBAW - tcFW, yInner, ySilver, '#c0c4c8', 0.8, 0.30);
        } else {
          R(baX + tcBAW,             yInner, tcPT*0.45, doorH, BLK, null, null, 0.32);
          R(baX + tcBAW + tcPT*0.45, yInner, tcPT*0.35, doorH, BLK, null, null, 0.16);
          R(baX + tcBAW + tcPT*0.80, yInner, tcPT*0.20, doorH, BLK, null, null, 0.07);
          lineV(baX + tcFW, yInner, ySilver, '#c0c4c8', 0.8, 0.30);
        }
      }

      // 키쪽 경계 프레임 (주색상↔베이스 구분)
      var sepX = keyLeft ? baX : (baX + tcBAW - tcFW);
      R(sepX, yInner, tcFW, doorH, tcFrC);
      R(baX, yInner,         tcBAW, tcFH, tcFrC);
      R(baX, ySilver - tcFH, tcBAW, tcFH, tcFrC);

      // 베이스 영역 안에 균등 배치 몰딩
      var tcGapW = (tcBAW - tcMCnt * tcMW) / (tcMCnt + 1);
      var mInnerY = yInner + tcFH;
      var mInnerH = doorH - tcFH * 2;
      var mInnerW = tcMW - tcMFW * 2;

      for (var tci = 0; tci < tcMCnt; tci++) {
        var mAbsX = baX + tcGapW + tci * (tcMW + tcGapW);
        // Level 2: 몰딩이 베이스 위로 tcPT만큼 돌출
        if (tcPT > 0) {
          R(mAbsX + tcMW,              yInner, tcPT*0.45, doorH, BLK, null, null, 0.32);
          R(mAbsX + tcMW + tcPT*0.45,  yInner, tcPT*0.35, doorH, BLK, null, null, 0.16);
          R(mAbsX + tcMW + tcPT*0.80,  yInner, tcPT*0.20, doorH, BLK, null, null, 0.07);
          lineV(mAbsX, yInner, ySilver, '#38383e', 1.2, 0.55);
        }
        R(mAbsX,               yInner, tcMFW, doorH, tcFrC);
        R(mAbsX + tcMW - tcMFW, yInner, tcMFW, doorH, tcFrC);
        R(mAbsX, yInner,          tcMW, tcFH, tcFrC);
        R(mAbsX, ySilver - tcFH,  tcMW, tcFH, tcFrC);
        shapes.push({ t:'photo',
          x: (mAbsX+tcMFW)*sc, y: mInnerY*sc,
          w: mInnerW*sc, h: mInnerH*sc,
          src: tcMoldSrc });
      }
    }

    // ── keystrips: 키쪽부터 고정간격 세로 몰딩 (L115) ──
    if (design === 'keystrips') {
      var ksW   = d.moldW    || 100;
      var ksG   = d.gap      || 50;
      var ksC   = d.count    || 5;
      var ksFW  = d.frameW   || 8;
      var ksPT  = d.protrude || 0;
      var ksFrC = '#0e0e12';
      var ksMoldSrc = d.moldSrc || panelSrc;
      var ksInnerW = ksW - ksFW * 2;

      function ksRenderMold(absX) {
        if (ksPT > 0) {
          R(absX + ksW,              yInner, ksPT*0.45, doorH, BLK, null, null, 0.32);
          R(absX + ksW + ksPT*0.45,  yInner, ksPT*0.35, doorH, BLK, null, null, 0.16);
          R(absX + ksW + ksPT*0.80,  yInner, ksPT*0.20, doorH, BLK, null, null, 0.07);
        }
        R(absX,              yInner, ksFW, doorH, ksFrC);
        R(absX + ksW - ksFW, yInner, ksFW, doorH, ksFrC);
        shapes.push({ t:'photo', x:(absX+ksFW)*sc, y:yInner*sc, w:ksInnerW*sc, h:doorH*sc, src:ksMoldSrc });
        if (ksPT > 0) lineV(absX, yInner, ySilver, '#38383e', 1.2, 0.55);
      }

      for (var ki = 0; ki < ksC; ki++) {
        var ksRelX = ksG + ki * (ksW + ksG);
        var ksAbsX = keyLeft ? (xDR - ksRelX - ksW) : (xDL + ksRelX);
        ksRenderMold(ksAbsX);
      }
    }

    // ── slit: 세로 유리 슬릿 (L118, L121) ──
    if (design === 'slit') {
      var splitDark = d.splitDark || false;
      var splitFrac = d.splitFrac || 0.40;

      if (splitDark) {
        var splitX = xDL + doorWmm * splitFrac;
        R(xDL, yInner, splitX - xDL, doorH, '#18181c', null, null, 0.82);
        seamV(splitX, yInner, ySilver);
      }

      var slitW, slitX, slitH, slitY, sltFW;

      if (d.hingeOffMM != null) {
        // 절대 mm 방식 (L118)
        sltFW  = d.frameW  || 50;
        slitW  = d.glassW  || 150;
        var topMM = d.topMM || 250;
        slitX  = keyLeft
          ? (xDR - d.hingeOffMM - sltFW - slitW)
          : (xDL + d.hingeOffMM + sltFW);
        slitY  = yInner + topMM;
        slitH  = doorH - topMM * 2;
      } else {
        // 비율 방식 (L121 등)
        var xFrac = d.xFrac || 0.72;
        var wFrac = d.wFrac || 0.10;
        var mFrac = d.mFrac || 0.10;
        sltFW  = 18;
        slitW  = doorWmm * wFrac;
        slitX  = xDL + doorWmm * xFrac - slitW / 2;
        slitH  = doorH * (1 - mFrac * 2);
        slitY  = yInner + doorH * mFrac;
      }

      // 검정 프레임 박스
      var slitPT = d.protrude || 0;
      protrudeBox(slitX - sltFW, slitY - sltFW, slitW + sltFW * 2, slitH + sltFW * 2, slitPT);
      R(slitX - sltFW, slitY - sltFW, slitW + sltFW * 2, slitH + sltFW * 2, BLK);
      // 유리
      R(slitX, slitY, slitW, slitH, 'glass');
      R(slitX, slitY, slitW, slitH, 'none', '#000', 1.5);
    }

    // ── keycol: 키쪽 LB(리스타블랙) + DS(다크서스) 스트립 + 선택판재 (L120) ──
    if (design === 'keycol') {
      var kcKW    = d.keyW   || 200;
      var kcSW    = d.stripW || 10;
      var kcLbSrc = d.lbSrc  || '/ref/color/%EA%B0%95%ED%8C%90/LB.jpg';
      var kcDsSrc = d.dsSrc  || '/ref/color/%EA%B0%95%ED%8C%90/DS.jpg';

      // 키쪽 200mm LB 판재
      var kcLbX = keyLeft ? xDL : (xDR - kcKW);
      shapes.push({ t:'photo', x:kcLbX*sc, y:yInner*sc, w:kcKW*sc, h:doorH*sc, src:kcLbSrc });

      // 경계 10mm DS 스트립
      var kcDsX = keyLeft ? (xDL + kcKW) : (xDR - kcKW - kcSW);
      shapes.push({ t:'photo', x:kcDsX*sc, y:yInner*sc, w:kcSW*sc, h:doorH*sc, src:kcDsSrc });
    }

    // ── keysplit: 키쪽 DS판재 200mm + 10mm블랙 + 5분할 (L123) ──
    if (design === 'keysplit') {
      var ksPW  = d.keyPanelW  || 200;
      var ksSW  = d.sepW       || 10;
      var ksN   = d.splitCount || 5;
      var ksBarW = d.splitBarW || 10;
      var ksDsSrc = d.dsSrc || '/ref/color/%EA%B0%95%ED%8C%90/DS.jpg';

      // 키쪽 DS 판재
      var dsPanelX = keyLeft ? xDL : (xDR - ksPW);
      shapes.push({ t:'photo', x:dsPanelX*sc, y:yInner*sc, w:ksPW*sc, h:doorH*sc, src:ksDsSrc });

      // DS↔섹션 경계 10mm 블랙 알미늄
      var sep1X = keyLeft ? (xDL + ksPW) : (xDR - ksPW - ksSW);
      R(sep1X, yInner, ksSW, doorH, BLK);

      // 나머지 영역 가로 5분할 (패널은 panelFill로 이미 채워짐, 가로 구분선만 그림)
      var remainX = keyLeft ? (xDL + ksPW + ksSW) : xDL;
      var remainW = doorWmm - ksPW - ksSW;
      var ksSH = (doorH - (ksN - 1) * ksBarW) / ksN;
      var hpos = yInner;
      for (var ksi2 = 0; ksi2 < ksN; ksi2++) {
        hpos += ksSH;
        if (ksi2 < ksN - 1) {
          R(remainX, hpos, remainW, ksBarW, BLK);
          hpos += ksBarW;
        }
      }
    }

    // ── moldglass: 경첩쪽 100mm몰딩 + 유리 + 200mm몰딩 (L121) ──
    if (design === 'moldglass') {
      var mgHG  = d.hingeGap   || 100;
      var mgM1  = d.moldW1     || 100;
      var mgG1  = d.gap1       || 40;
      var mgFW  = d.frameW     || 40;
      var mgGW  = d.glassW     || 60;
      var mgTM  = d.topMM      || 250;
      var mgG2  = d.gap2       || 40;
      var mgM2  = d.moldW2     || 200;
      var mgMFW = d.moldFrameW || 8;
      var mgMFH = d.moldFrameH || 2;
      var mgFrC = '#0e0e12';
      var mgPT  = d.protrude || 0;
      var mgMoldSrc   = d.moldSrc || panelSrc;
      var mgGlassUnitW = mgFW * 2 + mgGW;
      var mgSlitH = doorH - mgTM * 2;
      var mgSlitY = yInner + mgTM;

      // 첫번째 몰딩 (경첩쪽, 100mm)
      var mld1X = keyLeft ? (xDR - mgHG - mgM1) : (xDL + mgHG);
      if (mgPT > 0) {
        R(mld1X + mgM1,              yInner, mgPT*0.45, doorH, BLK, null, null, 0.32);
        R(mld1X + mgM1 + mgPT*0.45,  yInner, mgPT*0.35, doorH, BLK, null, null, 0.16);
        R(mld1X + mgM1 + mgPT*0.80,  yInner, mgPT*0.20, doorH, BLK, null, null, 0.07);
        lineV(mld1X, yInner, ySilver, '#38383e', 1.2, 0.55);
      }
      R(mld1X,                yInner, mgMFW, doorH, mgFrC);
      R(mld1X + mgM1 - mgMFW, yInner, mgMFW, doorH, mgFrC);
      R(mld1X, yInner,           mgM1, mgMFH, mgFrC);
      R(mld1X, ySilver - mgMFH,  mgM1, mgMFH, mgFrC);
      shapes.push({ t:'photo',
        x:(mld1X+mgMFW)*sc, y:(yInner+mgMFH)*sc,
        w:(mgM1-mgMFW*2)*sc, h:(doorH-mgMFH*2)*sc, src:mgMoldSrc });

      // 유리 (L118과 동일 방식: 40mm 블랙 + 60mm 유리 + 40mm 블랙, 상하 250mm 여백)
      var glassUnitX = keyLeft
        ? (xDR - mgHG - mgM1 - mgG1 - mgGlassUnitW)
        : (xDL + mgHG + mgM1 + mgG1);
      var glassX = glassUnitX + mgFW;
      protrudeBox(glassUnitX, mgSlitY - mgFW, mgGlassUnitW, mgSlitH + mgFW * 2, mgPT);
      R(glassUnitX, mgSlitY - mgFW, mgGlassUnitW, mgSlitH + mgFW * 2, BLK);
      R(glassX, mgSlitY, mgGW, mgSlitH, 'glass');
      R(glassX, mgSlitY, mgGW, mgSlitH, 'none', '#000', 1.5);

      // 두번째 몰딩 (키쪽, 200mm)
      var mld2X = keyLeft
        ? (xDR - mgHG - mgM1 - mgG1 - mgGlassUnitW - mgG2 - mgM2)
        : (xDL + mgHG + mgM1 + mgG1 + mgGlassUnitW + mgG2);
      if (mgPT > 0) {
        R(mld2X + mgM2,              yInner, mgPT*0.45, doorH, BLK, null, null, 0.32);
        R(mld2X + mgM2 + mgPT*0.45,  yInner, mgPT*0.35, doorH, BLK, null, null, 0.16);
        R(mld2X + mgM2 + mgPT*0.80,  yInner, mgPT*0.20, doorH, BLK, null, null, 0.07);
        lineV(mld2X, yInner, ySilver, '#38383e', 1.2, 0.55);
      }
      R(mld2X,                yInner, mgMFW, doorH, mgFrC);
      R(mld2X + mgM2 - mgMFW, yInner, mgMFW, doorH, mgFrC);
      R(mld2X, yInner,           mgM2, mgMFH, mgFrC);
      R(mld2X, ySilver - mgMFH,  mgM2, mgMFH, mgFrC);
      shapes.push({ t:'photo',
        x:(mld2X+mgMFW)*sc, y:(yInner+mgMFH)*sc,
        w:(mgM2-mgMFW*2)*sc, h:(doorH-mgMFH*2)*sc, src:mgMoldSrc });
    }

    // ── gothic: 4줄 블랙 스트립 + 중앙 상단 이미지 (L122) ──
    if (design === 'gothic') {
      var gtLW  = d.lineW    || 10;
      var gtLG  = d.lineGap  || 100;
      var gtLC  = d.lineCount || 4;
      var gtGW  = d.glassW   || 180;
      var gtGH  = d.glassH   || 250;
      var gtTOP = d.topOff   || 300;
      var gtFW  = d.frameW   || 30;

      var dc = xDL + doorWmm / 2;

      // 4줄 세로 블랙 알미늄 (문 중앙 기준)
      var totalLW = gtLC * gtLW + (gtLC - 1) * gtLG;
      var lStartX = dc - totalLW / 2;
      for (var gli = 0; gli < gtLC; gli++) {
        R(lStartX + gli * (gtLW + gtLG), yInner, gtLW, doorH, BLK);
      }

      // 중앙 상단 이미지 배치 (이전 유리창+프레임 위치)
      var glY = yInner + gtTOP;
      var imgW = (gtGW + gtFW * 2) * 1.8;
      var imgH = (gtGH + gtFW * 2) * 1.8;
      var imgX = dc - imgW / 2;
      var imgY = glY - gtFW;
      shapes.push({ t:'image', x:imgX*sc, y:imgY*sc, w:imgW*sc, h:imgH*sc,
        href:'/ref/color/%EA%B8%B0%ED%83%80/122.png',
        preserveAspect:'xMidYMid meet' });
    }

    // ── hplanks: 가로 플랭크 줄눈 (L123, L128) ──
    if (design === 'hplanks') {
      var count2  = d.count   || 10;
      var barFrac = (d.barFrac !== undefined) ? d.barFrac : -1;
      var barW2   = d.barW    || 40;

      for (var i = 1; i < count2; i++) {
        seamH(xDL, xDR, yInner + doorH * i / count2);
      }

      if (barFrac >= 0) {
        var barX = xDL + doorWmm * barFrac - barW2 / 2;
        R(barX, yInner, barW2, doorH, '#8a8e92');
        R(barX + barW2 * 0.15, yInner, barW2 * 0.30, doorH, '#bcc0c4', null, null, 0.55);
        R(barX, yInner, barW2, doorH, 'none', '#555555', 0.8);
        seamV(barX,          yInner, ySilver);
        seamV(barX + barW2,  yInner, ySilver);
      }
    }

    // ── hingestrips: 경첩쪽에서 고정간격 세로 몰딩 N개 (L129) ──
    if (design === 'hingestrips') {
      var hsHG  = d.hingeGap || 150;
      var hsMW  = d.moldW    || 20;
      var hsMG  = d.moldGap  || 100;
      var hsN   = d.count    || 5;
      var hsFW  = d.frameW   || 3;
      var hsFH  = d.frameH   || 2;
      var hsPT  = d.protrude || 0;
      var hsFrC = '#0e0e12';
      var hsMoldSrc = panelSrc;
      var hsInnerW = hsMW - hsFW * 2;
      var hsInnerH = doorH - hsFH * 2;
      var hsInnerY = yInner + hsFH;

      for (var hsi = 0; hsi < hsN; hsi++) {
        var hsDist = hsHG + hsi * (hsMW + hsMG);
        var hsMX   = keyLeft ? (xDR - hsDist - hsMW) : (xDL + hsDist);

        // 돌출 캐스트 섀도 (몰딩 우측 3단 페이드)
        if (hsPT > 0) {
          R(hsMX + hsMW,               yInner, hsPT * 0.45, doorH, BLK, null, null, 0.32);
          R(hsMX + hsMW + hsPT * 0.45, yInner, hsPT * 0.35, doorH, BLK, null, null, 0.16);
          R(hsMX + hsMW + hsPT * 0.80, yInner, hsPT * 0.20, doorH, BLK, null, null, 0.07);
        }

        // 몰딩 프레임 + 내부 판재
        R(hsMX,                yInner,       hsFW, doorH, hsFrC);
        R(hsMX + hsMW - hsFW,  yInner,       hsFW, doorH, hsFrC);
        R(hsMX,                yInner,       hsMW, hsFH,  hsFrC);
        R(hsMX,                ySilver-hsFH, hsMW, hsFH,  hsFrC);
        if (hsInnerW > 0 && hsMoldSrc) {
          shapes.push({ t:'photo', x:(hsMX+hsFW)*sc, y:hsInnerY*sc, w:hsInnerW*sc, h:hsInnerH*sc, src:hsMoldSrc });
        }

        // 좌측 엣지 하이라이트
        if (hsPT > 0) {
          lineV(hsMX, yInner, ySilver, '#38383e', 1.2, 0.55);
        }
      }
    }
  }

  // ═══════════════════════════════════════════
  //  로이도어 빌더
  // ═══════════════════════════════════════════
  function buildRoy(state, data, M, panelSrc) {
    var shapes = [];

    // ── 로이도어 고정 치수 (mm, 엑셀 참조) ──
    var L = {
      outFr:  30,  // 좌우 외부 프레임
      topFr:  90,  // 상부 프레임 (남마 없음)
      topFr2: 20,  // 남마 있음: 최상단
      topFr1: 20,  // 남마 있음: 문 바로 위
      btmSlv: 20,  // 문지방
      mull:   20   // 멀리언 (소대↔문 사이)
    };

    var fw  = clamp(state.fw, 500, 5000, 1500);
    var fh  = clamp(state.fh, 1000, 4000, 2300);
    var dw  = clamp(state.dw, 200, 3000, 950);
    var VW  = 400, sc = VW / fw, VH = fh * sc;
    var BLK = '#0c0c0d', SLV = '#8a8c8f';
    var frameSameColor = M.frameSameColor === true;
    var tileWidthPx  = M.tileWidthMM  ? M.tileWidthMM  * sc : 0;
    var panelRealHPx = M.panelRealH   ? M.panelRealH   * sc : 0;
    var seamOp1 = frameSameColor ? 0.04 : 0.95;
    var seamOp2 = frameSameColor ? 0.02 : 0.50;

    var keyLeft = (state.hinge !== 'L');
    var hasL = (state.glass === 'L' || state.glass === 2);
    var hasR = (state.glass === 'R' || state.glass === 2);

    // ── 수직 좌표 ──
    var hasFix = state.fix === true || state.fix === 'true';
    var dh = clamp(state.dh, 500, 3900, 0);
    var yInner, doorH, ySilver, yFix, fixH;
    if (!hasFix) {
      yFix = 0; fixH = 0;
      yInner = L.topFr;
      doorH  = fh - L.topFr - L.btmSlv;
    } else {
      var dhUsed = (dh >= 500 && dh < fh - 110) ? dh : Math.max(500, fh - L.topFr2 - L.topFr1 - L.btmSlv - 300);
      yFix   = L.topFr2;
      fixH   = Math.max(50, fh - L.topFr2 - L.topFr1 - dhUsed - L.btmSlv);
      yInner = yFix + fixH + L.topFr1;
      doorH  = dhUsed;
    }
    ySilver = yInner + doorH;

    // ── 수평 좌표 ──
    // 소대 없음: 문폭 = fw-60 / 소대 있음: 문폭 = dw 입력값
    var innerW   = fw - 2 * L.outFr;
    var mullLW   = hasL ? L.mull : 0;
    var mullRW   = hasR ? L.mull : 0;
    var doorWmm  = (hasL || hasR)
                   ? Math.min(dw, innerW - mullLW - mullRW)
                   : innerW;
    var sideSpace  = innerW - doorWmm - mullLW - mullRW;
    var leftSideW  = hasL ? (hasR ? sideSpace / 2 : sideSpace) : 0;
    var rightSideW = hasR ? (hasL ? sideSpace / 2 : sideSpace) : 0;

    var xSL = L.outFr;                         // 좌측 소대 시작
    var xML = L.outFr + leftSideW;             // 좌측 멀리언 시작
    var xDL = xML + mullLW;                    // 문짝 좌측
    var xDR = xDL + doorWmm;                   // 문짝 우측
    var xMR = xDR;                             // 우측 멀리언 시작
    var xSR = xMR + mullRW;                    // 우측 소대 시작

    // rect 헬퍼
    function R(xmm, ymm, wmm, hmm, fill, stroke, sw, opacity) {
      if (wmm <= 0 || hmm <= 0) return;
      var s = { t:'rect', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, fill:fill };
      if (stroke) { s.stroke = stroke; s.sw = sw || 1; }
      if (opacity != null) s.opacity = opacity;
      shapes.push(s);
    }
    // lineV: pushRoyDesign 내부와 spRenderMold/ksRenderSideMold(buildRoy 소대 렌더) 양쪽에서 사용
    function lineV(xmm, y1mm, y2mm, stroke, sw, op) {
      var x = xmm * sc;
      shapes.push({ t:'line', x1:x, y1:y1mm*sc, x2:x, y2:y2mm*sc, stroke:stroke, sw:sw, opacity:op == null ? 1 : op });
    }

    function panelFill(xmm, ymm, wmm, hmm) {
      if (wmm <= 0 || hmm <= 0) return;
      if (panelSrc && tileWidthPx > 0) {
        shapes.push({ t:'photoTile', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, src:panelSrc, tileW:tileWidthPx });
      } else if (panelSrc && panelRealHPx > 0) {
        // 이미지를 실제 비율(mm→px)로 고정, 문짝 상단 기준 배치 후 클리핑.
        // 판재(panelRealH, L128 2400)보다 높으면 같은 사진을 아래로 이어 붙여 끝까지 채움
        // — 남마 없이 2500 넘는 특수제작은 프레임 높이 3000까지 가능(희수 12/8, 전엔 2400 아래가 검게 비었음)
        realPhoto(xmm, ymm, wmm, hmm, wmm);
      } else if (panelSrc) {
        shapes.push({ t:'photo', x:xmm*sc, y:0, w:wmm*sc, h:fh*sc,
                      clipY:ymm*sc, clipH:hmm*sc, src:panelSrc });
      } else {
        R(xmm, ymm, wmm, hmm, '#5a4a3a');
      }
      var bdr = { t:'rect', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, fill:'none', stroke:'#000000', sw:1.5 };
      if (frameSameColor) bdr.opacity = 0.03;
      shapes.push(bdr);
    }

    // 실제 비율 사진(panelRealH) — 문짝 상단 기준으로 판재 길이마다 아래·위로 이어 붙이고 이 칸만 잘라 보임.
    // boxWmm = 사진 상자 폭: 판은 자기 폭, 틀·기둥은 문짝 폭으로 — 같은 상자라야 줄눈(결) 높이가 문짝과 맞는다
    // (희수 12/8: 2400 넘는 문은 아래가 검게 비고, 가운데 기둥은 4mm 칸에 사진을 따로 맞춰 결이 어긋나 깨져 보였음)
    function realPhoto(xmm, ymm, wmm, hmm, boxWmm) {
      var pyA = ymm * sc, pyB = (ymm + hmm) * sc, y0 = yInner * sc;
      var bw = boxWmm * sc, bx = (xmm + wmm / 2) * sc - bw / 2;
      var k0 = Math.floor((pyA - y0) / panelRealHPx);
      for (var pk = k0; pk < k0 + 8; pk++) {
        var pty = y0 + pk * panelRealHPx;
        if (pty >= pyB) break;
        var pcy = Math.max(pyA, pty), pch = Math.min(pyB, pty + panelRealHPx) - pcy;
        if (pch > 0.01)
          shapes.push({ t:'photo', x:bx, y:pty, w:bw, h:panelRealHPx,
                        clipX:xmm*sc, clipW:wmm*sc, clipY:pcy, clipH:pch, src:panelSrc });
      }
    }

    function frameFill(xmm, ymm, wmm, hmm) {
      if (wmm <= 0 || hmm <= 0) return;
      if (panelSrc && panelRealHPx > 0 && !(tileWidthPx > 0)) {
        realPhoto(xmm, ymm, wmm, hmm, doorWmm);
      } else if (panelSrc) {
        shapes.push({ t:'photo', x:xmm*sc, y:0, w:wmm*sc, h:fh*sc,
                      clipY:ymm*sc, clipH:hmm*sc, src:panelSrc });
      } else {
        R(xmm, ymm, wmm, hmm, '#5a4a3a');
      }
    }

    function sidelightFill(xmm, ymm, wmm, hmm) {
      if (wmm <= 0 || hmm <= 0) return;
      if (state.material === 'glass') {
        var sf = 60;
        var gx = xmm + sf, gy = ymm + sf;
        var gw = wmm - sf * 2, gh = hmm - sf * 2;
        if (frameSameColor) { frameFill(xmm, ymm, wmm, hmm); } else { R(xmm, ymm, wmm, hmm, BLK); }
        if (gw > 0 && gh > 0) {
          R(gx, gy, gw, gh, 'glass');
          if (!frameSameColor) R(gx, gy, gw, gh, 'none', '#000000', 1.5);
        }
        if (!frameSameColor) {
          var xR = xmm + wmm, yB = ymm + hmm;
          seamD(xmm,    ymm,    xmm+sf, ymm+sf);
          seamD(xR-sf,  ymm+sf, xR,     ymm);
          seamD(xmm,    yB,     xmm+sf, yB-sf);
          seamD(xR-sf,  yB-sf,  xR,     yB);
        }
      } else {
        panelFill(xmm, ymm, wmm, hmm);
      }
    }

    // ── 1. 전체 배경 ──
    R(0, 0, fw, fh, BLK);

    // ── 1a. 알루미늄 프레임 ──
    if (frameSameColor) {
      frameFill(0,            0, L.outFr,  fh);
      frameFill(fw - L.outFr, 0, L.outFr,  fh);
      if (!hasFix) {
        frameFill(L.outFr, 0, innerW, yInner);
      } else {
        frameFill(L.outFr, 0,                  innerW, L.topFr2);
        frameFill(L.outFr, yInner - L.topFr1,  innerW, L.topFr1);
      }
    } else {
      R(0,            0, L.outFr,     fh, 'almV');
      R(fw - L.outFr, 0, L.outFr,     fh, 'almV');
      if (!hasFix) {
        R(L.outFr, 0, innerW, yInner, 'almH');
      } else {
        R(L.outFr, 0,                  innerW, L.topFr2,  'almH');
        R(L.outFr, yInner - L.topFr1,  innerW, L.topFr1,  'almH');
      }
    }

    // ── 2. 문짝 ──
    panelFill(xDL, yInner, doorWmm, doorH);

    // ── 3. 소대 ──
    if (leftSideW  > 0) sidelightFill(xSL, yInner, leftSideW,  doorH);
    if (rightSideW > 0) sidelightFill(xSR, yInner, rightSideW, doorH);

    // ── 4. 남마 패널 ──
    if (hasFix && fixH > 0) {
      if (state.fixMat === 'glass') {
        R(L.outFr, yFix, innerW, fixH, 'glass');
        R(L.outFr, yFix, innerW, fixH, 'none', '#000000', 1.5);
      } else {
        panelFill(L.outFr, yFix, innerW, fixH);
      }
    }

    // ── 9. 멀리언 ──
    var isOpenSide = state.sideType === 'open';
    function openSideFill(xmm, ymm, wmm, hmm) {
      // border 없이 재질만 그림 (경계선 제거용). 양쪽 2px씩 더 넓혀 도어 border 완전 덮음
      var px = 2 / sc;
      var x0 = xmm - px, w0 = wmm + px * 2;
      if (state.material === 'glass') {
        R(x0, ymm, w0, hmm, BLK);  // 유리 소대 외곽은 블랙 프레임이므로 BLK로 덮음
      } else if (panelSrc && tileWidthPx > 0) {
        shapes.push({ t:'photoTile', x:x0*sc, y:ymm*sc, w:w0*sc, h:hmm*sc, src:panelSrc, tileW:tileWidthPx });
      } else if (panelSrc && panelRealHPx > 0) {
        realPhoto(x0, ymm, w0, hmm, doorWmm);   // 나무 판재(L128) — 결을 문짝과 맞춤(희수 12/8)
      } else if (panelSrc) {
        shapes.push({ t:'photo', x:x0*sc, y:0, w:w0*sc, h:fh*sc, clipY:ymm*sc, clipH:hmm*sc, src:panelSrc });
      } else {
        R(x0, ymm, w0, hmm, '#5a4a3a');
      }
    }
    if (hasL) {
      if (isOpenSide) openSideFill(xML, yInner, L.mull, doorH);
      else if (frameSameColor) frameFill(xML, yInner, L.mull, doorH);
      else R(xML, yInner, L.mull, doorH, 'almV');
    }
    if (hasR) {
      if (isOpenSide) openSideFill(xMR, yInner, L.mull, doorH);
      else if (frameSameColor) frameFill(xMR, yInner, L.mull, doorH);
      else R(xMR, yInner, L.mull, doorH, 'almV');
    }

    // ── 9b. 조인트 심 라인 ──
    function seamH(x1mm, x2mm, ymm) {
      if (x2mm <= x1mm) return;
      var y = ymm * sc;
      shapes.push({ t:'line', x1:x1mm*sc, y1:y,     x2:x2mm*sc, y2:y,     stroke:'#000000', sw:1.8, opacity:seamOp1 });
      shapes.push({ t:'line', x1:x1mm*sc, y1:y+1.5, x2:x2mm*sc, y2:y+1.5, stroke:'#30303e', sw:0.7, opacity:seamOp2 });
    }
    function seamV(xmm, y1mm, y2mm) {
      if (y2mm <= y1mm) return;
      var x = xmm * sc;
      shapes.push({ t:'line', x1:x,     y1:y1mm*sc, x2:x,     y2:y2mm*sc, stroke:'#000000', sw:1.8, opacity:seamOp1 });
      shapes.push({ t:'line', x1:x+1.5, y1:y1mm*sc, x2:x+1.5, y2:y2mm*sc, stroke:'#30303e', sw:0.7, opacity:seamOp2 });
    }
    function seamD(x1mm, y1mm, x2mm, y2mm) {
      shapes.push({ t:'line', x1:x1mm*sc, y1:y1mm*sc, x2:x2mm*sc, y2:y2mm*sc, stroke:'#000000', sw:1.8, opacity:seamOp1 });
      shapes.push({ t:'line', x1:x1mm*sc+1, y1:y1mm*sc+1, x2:x2mm*sc+1, y2:y2mm*sc+1, stroke:'#30303e', sw:0.7, opacity:seamOp2 });
    }
    // 상부 ↔ 기둥
    seamV(L.outFr,        0, yInner);
    seamV(fw - L.outFr,   0, yInner);
    seamH(L.outFr, fw - L.outFr, yInner);
    // 멀리언 T 접합 (소대개폐 시 멀리언 경계선 생략, 대신 판재 경계 살짝 표시)
    if (hasL && !isOpenSide) { seamV(xML, yInner, yInner+5); seamV(xDL, yInner, yInner+5); }
    if (hasR && !isOpenSide) { seamV(xMR, yInner, yInner+5); seamV(xSR, yInner, yInner+5); }
    if (isOpenSide) {
      if (hasL) lineV(xDL, yInner, ySilver, '#000000', 3.0, 0.56);
      if (hasR) lineV(xMR, yInner, ySilver, '#000000', 3.0, 0.56);
    }
    // 하부 실버
    seamH(L.outFr, fw - L.outFr, ySilver);
    seamV(L.outFr,        ySilver, ySilver + L.btmSlv);
    seamV(fw - L.outFr,   ySilver, ySilver + L.btmSlv);
    if (hasL) { seamV(xML, ySilver-5, ySilver); seamV(xDL, ySilver-5, ySilver); }
    if (hasR) { seamV(xMR, ySilver-5, ySilver); seamV(xSR, ySilver-5, ySilver); }
    // 남마
    if (hasFix && fixH > 0) {
      seamH(L.outFr, fw - L.outFr, L.topFr2);
      seamH(L.outFr, fw - L.outFr, yInner - L.topFr1);
    }

    // ── 10. 하부 실버 문지방 ──
    R(L.outFr, ySilver, innerW, L.btmSlv, SLV);
    R(L.outFr, ySilver, innerW, L.btmSlv, 'none', '#000000', 1.5);

    // ── 11. 경첩 ──
    var hW = 22, hH = 150;
    var hingeEdges = isOpenSide
      ? [L.outFr, fw - L.outFr]          // 소대개폐: 좌우 외부 프레임에 경첩
      : [keyLeft ? xDR : xDL];           // 일반: 경첩 방향 한쪽
    hingeEdges.forEach(function(hingeEdge) {
      var hX = hingeEdge - hW / 2;
      if (frameSameColor) {
        [yInner + 150, yInner + 400, ySilver - 250 - hH].forEach(function(hY) {
          frameFill(hX, hY, hW, hH);
          R(hX, hY, hW, hH, 'none', '#000000', 0.25);
        });
      } else {
        [yInner + 150, yInner + 400, ySilver - 250 - hH].forEach(function(hY) {
          shapes.push({ t:'image', x:hX*sc, y:hY*sc, w:hW*sc, h:hH*sc,
                        href:'/ref/hinge/%EA%B2%BD%EC%B2%A9.jpg' });
          shapes.push({ t:'rect', x:hX*sc, y:hY*sc, w:hW*sc, h:hH*sc, fill:'#1a1a1a', opacity:0.70 });
        });
      }
    });

    // ── 11b. 디자인 포인트 ──
    var dp = M.designParams ? Object.assign({}, M.designParams) : {};
    if (M.design === 'splitstrips' || M.design === 'threecol' || M.design === 'keystrips' || M.design === 'moldglass') {
      var dpFolder = encodeURIComponent(M.colorFolder || '강판');
      dp.moldSrc = '/ref/color/' + dpFolder + '/' + encodeURIComponent(state.moldColor || 'MB') + '.jpg';
      if (M.design === 'threecol') {
        dp.baseSrc = '/ref/color/' + dpFolder + '/' + encodeURIComponent(state.baseColor || 'MB') + '.jpg';
      }
    }
    if (M.design === 'keycol' || M.design === 'keysplit' || M.design === 'hingecol') {
      var dpFolder2 = encodeURIComponent(M.colorFolder || '강판');
      dp.lbSrc = '/ref/color/' + dpFolder2 + '/LB.jpg';
      dp.dsSrc = '/ref/color/' + dpFolder2 + '/DS.jpg';
    }
    pushRoyDesign(M.design, dp, shapes, sc,
      xDL, xDR, yInner, ySilver, doorH, doorWmm, keyLeft, panelSrc, fh, BLK, SLV);

    // ── 11c. 소대 몰딩 (splitstrips 전용, 외부 프레임쪽에서 안쪽으로) ──
    if (M.design === 'splitstrips') {
      var spW   = dp.mw       || 40;
      var spG   = dp.gw       || 40;
      var spFW  = dp.frameW   || 8;
      var spFH  = dp.frameH   || 2;
      var spKS  = dp.keyStop  || 50;
      var spPT  = dp.protrude || 0;
      var spFrC = '#0e0e12';
      var spMoldSrc = dp.moldSrc;
      var spInnerY = yInner + spFH;
      var spInnerH = doorH - spFH * 2;
      var spInnerW = spW - spFW * 2;

      function spRenderMold(absX) {
        // 소프트 섀도
        if (spPT > 0) {
          R(absX + spW,       yInner, 17, doorH, BLK, null, null, 0.40);
          R(absX + spW + 17,  yInner, 23, doorH, BLK, null, null, 0.20);
          R(absX + spW + 40,  yInner, 33, doorH, BLK, null, null, 0.08);
          lineV(absX, yInner, ySilver, '#c8cace', 0.8, 0.20);
        }
        R(absX,              yInner, spFW, doorH, spFrC);
        R(absX + spW - spFW, yInner, spFW, doorH, spFrC);
        R(absX, yInner,         spW, spFH, spFrC);
        R(absX, ySilver - spFH, spW, spFH, spFrC);
        shapes.push({ t:'photo', x:(absX+spFW)*sc, y:spInnerY*sc, w:spInnerW*sc, h:spInnerH*sc, src:spMoldSrc });
      }

      if (leftSideW > 0 && state.material !== 'glass') {
        var spLPos = spG; // 외부 프레임과의 초기 간격 (문짝 hingeInitGap과 동일 개념)
        while ((leftSideW - spLPos - spW) > spKS) {
          spRenderMold(xSL + spLPos);
          spLPos += spW + spG;
        }
      }

      if (rightSideW > 0 && state.material !== 'glass') {
        var spRPos = spG; // 외부 프레임과의 초기 간격
        while ((rightSideW - spRPos - spW) > spKS) {
          spRenderMold(xSR + rightSideW - spRPos - spW);
          spRPos += spW + spG;
        }
      }
    }

    // ── 11d. 소대 몰딩 (keystrips 전용) ──
    if (M.design === 'keystrips' && state.material !== 'glass') {
      var ksW2    = dp.moldW     || 100;
      var ksG2    = dp.gap       || 50;
      var ksFW2   = dp.frameW    || 8;
      var ksPT2   = dp.protrude  || 0;
      var ksFrC2  = '#0e0e12';
      var ksMSrc2 = dp.moldSrc;
      var ksIW2   = ksW2 - ksFW2 * 2;

      function ksRenderSideMold(absX) {
        // 소프트 섀도
        if (ksPT2 > 0) {
          R(absX + ksW2,       yInner, 17, doorH, BLK, null, null, 0.40);
          R(absX + ksW2 + 17,  yInner, 23, doorH, BLK, null, null, 0.20);
          R(absX + ksW2 + 40,  yInner, 33, doorH, BLK, null, null, 0.08);
          lineV(absX, yInner, ySilver, '#c8cace', 0.8, 0.20);
        }
        R(absX,                yInner, ksFW2, doorH, ksFrC2);
        R(absX + ksW2 - ksFW2, yInner, ksFW2, doorH, ksFrC2);
        shapes.push({ t:'photo', x:(absX+ksFW2)*sc, y:yInner*sc, w:ksIW2*sc, h:doorH*sc, src:ksMSrc2 });
      }

      function ksRenderCentered(startX, sideW) {
        var n = Math.floor((sideW + ksG2) / (ksW2 + ksG2));
        if (n < 1) return;
        var totalW = n * ksW2 + (n - 1) * ksG2;
        var margin = (sideW - totalW) / 2;
        for (var ksi = 0; ksi < n; ksi++) {
          ksRenderSideMold(startX + margin + ksi * (ksW2 + ksG2));
        }
      }

      if (leftSideW > 0)  ksRenderCentered(xSL, leftSideW);
      if (rightSideW > 0) ksRenderCentered(xSR, rightSideW);
    }

    // ── 11e. 소대 가로분할 (keysplit 전용, 판재일 때) ──
    if (M.design === 'keysplit' && state.material !== 'glass') {
      var ksN4   = dp.splitCount || 5;
      var ksBW4  = dp.splitBarW  || 10;
      var ksSH4  = (doorH - (ksN4 - 1) * ksBW4) / ksN4;
      var ksFrC4 = '#0e0e12';

      function ksDrawSideBars(sideX, sideW) {
        var hp = yInner;
        for (var ki = 0; ki < ksN4; ki++) {
          hp += ksSH4;
          if (ki < ksN4 - 1) {
            R(sideX, hp, sideW, ksBW4, ksFrC4);
            hp += ksBW4;
          }
        }
      }

      if (leftSideW > 0)  ksDrawSideBars(xSL, leftSideW);
      if (rightSideW > 0) ksDrawSideBars(xSR, rightSideW);
    }

    // ── 12. 전자키 ──
    var keyData = data.keys && state.keyId
      ? (function() { for (var i = 0; i < data.keys.length; i++) if (data.keys[i].id === state.keyId) return data.keys[i]; return null; })()
      : null;
    var keyW = (keyData && keyData.w) ? keyData.w : 55;
    var keyH = (keyData && keyData.h) ? keyData.h : 230;
    var keyX = keyLeft ? (xDL + 55) : (xDR - 55 - keyW);
    var keyY = ySilver - 1000 - keyH / 2;
    if (keyData && keyData.image) {
      shapes.push({ t:'image', x:keyX*sc, y:keyY*sc, w:keyW*sc, h:keyH*sc, href:keyData.image });
    } else {
      R(keyX, keyY, keyW, keyH, '#1a1a1a');
      R(keyX, keyY, keyW, keyH, 'none', '#444444', 0.5);
    }

    // ── 14. 외곽 테두리 ──
    shapes.push({ t:'rect', x:0, y:0, w:VW, h:VH, fill:'none', stroke:'#000000', sw:1.5 });

    return {
      width: VW, height: VH, shapes: shapes,
      meta: {
        doorW: Math.round(doorWmm), doorH: Math.round(doorH),
        sideW: Math.round(Math.max(leftSideW, rightSideW)),
        nSide: (leftSideW > 0 ? 1 : 0) + (rightSideW > 0 ? 1 : 0),
        fixMM: Math.round(fixH)
      }
    };
  }

  // ═══════════════════════════════════════════
  //  리젠도어 빌더 (2026-11-23 시안)
  //  치수 출처: 리젠 작업지시서 No.40(251120) 엑셀
  //   - 문짝 가로 = 프레임 가로 − 80(소대 없음) / 입력값(소대 있음, 기본 960)   … E17
  //   - 문짝 세로 = 프레임 세로 − 25 − 85                                       … I17
  //   - 통바·문지방 = 가로 − 100 → 기둥 50, 문짝이 기둥을 10 덮음 → 보이는 기둥 40
  //   - 외소대 폭 = 가로 − 100 − 35 − 문 + 20 − 1, 양소대 = (가로 − 100 − 70 − 문 + 20 − 2) / 2  … AE23·AE24
  //   - 소대개폐 폭 = 가로 − 40 − 문 − 10 − 40                                   … AF33
  //   - 전면판 = 문짝 − 74 (문짝 알루미늄 테두리 37)                             … AM5·AN5
  //   - 모델별 전면판 나눔(키 쪽 200·240 등)                                     … AJ7~ 모델 표
  // ═══════════════════════════════════════════
  function buildRegen(state, data, M, panelSrc) {
    // 리젠도어는 소대·남마(사이드 픽스·상부 픽스) 모두 판재 — 유리 불가(희수 2026-11-23). 넘어온 값이 유리여도 판재로 그린다
    state = Object.assign({}, state, { material: 'panel', fixMat: 'panel' });
    var shapes = [];
    var G = {
      sideFr: 40,     // 문짝 옆 기둥이 보이는 폭
      sideFrSL: 50,   // 소대 옆 기둥이 보이는 폭
      topFr: 85,      // 문짝 위 가로대(뚜껑바 + 통바)가 보이는 높이
      btm: 25,        // 문지방
      mull: 25,       // 소대 기둥(35)에서 문짝이 10 덮고 남는 폭
      leaf: 37,       // 문짝 테두리(전면판 = 문짝 − 74)
      slBX: 14,       // 소대 판넬 좌우 테두리(판넬 = 소대 − 28)
      slBY: 34,       // 소대 판넬 상하 테두리(판넬 = 소대 높이 − 69)
      capFr: 30,      // 남마가 있을 때 맨 위 틀
      fixB: 20,       // 남마 20바
      joint: 6,       // 판넬 사이 줄(실제 틈 1.5 — 그림에서는 보이게 6)
      openGap: 10     // 소대개폐: 문짝과 소대 문짝 사이
    };
    var dp = M.designParams || {};

    var fw = clamp(state.fw, 500, 5000, 1300);
    var fh = clamp(state.fh, 1000, 4000, 2300);
    var dw = clamp(state.dw, 200, 3000, 960);
    var VW = 400, sc = VW / fw, VH = fh * sc;
    var BLK = '#0c0c0d', SLV = '#8a8c8f', LEAF = '#151517', JNT = '#070708';
    var POINT_SRC = '/ref/color/' + encodeURIComponent('복합판넬') + '/' + encodeURIComponent(dp.pointColor || '블랙') + '.jpg';
    var DS_SRC = '/ref/color/%EA%B0%95%ED%8C%90/DS.jpg';

    var keyLeft = (state.hinge !== 'L');
    var isOpen = (state.sideType === 'open');
    var hasL = (state.glass === 'L' || state.glass === 2);
    var hasR = (state.glass === 'R' || state.glass === 2);
    if (isOpen) { hasL = keyLeft; hasR = !keyLeft; }   // 소대개폐: 손잡이 쪽 소대가 열린다

    // ── 수직 ──
    var hasFix = state.fix === true || state.fix === 'true';
    var dh = clamp(state.dh, 500, 3900, 0);
    var yTop, doorH, yBar = 0, yFix = 0, fixH = 0;
    if (!hasFix) {
      yTop  = G.topFr;
      doorH = fh - G.topFr - G.btm;
    } else {
      var maxDh = fh - G.btm - G.topFr - G.capFr - 100;
      doorH = (dh >= 500 && dh <= maxDh) ? dh : Math.max(500, fh - G.btm - G.topFr - G.capFr - 300);
      yTop  = fh - G.btm - doorH;
      yBar  = yTop - G.topFr;
      yFix  = G.capFr;
      fixH  = Math.max(0, yBar - G.capFr);
    }
    var yBot = yTop + doorH;

    // ── 수평 ──
    var lf = (hasL && !isOpen) ? G.sideFrSL : G.sideFr;
    var rf = (hasR && !isOpen) ? G.sideFrSL : G.sideFr;
    var inner = fw - lf - rf;
    var mL = (hasL && !isOpen) ? G.mull : 0, mR = (hasR && !isOpen) ? G.mull : 0;
    var gL = (hasL && isOpen) ? G.openGap : 0, gR = (hasR && isOpen) ? G.openGap : 0;
    var nSide = (hasL ? 1 : 0) + (hasR ? 1 : 0);
    var doorW = nSide ? Math.min(dw, inner - mL - mR - gL - gR - 60 * nSide) : inner;
    if (doorW < 300) doorW = Math.min(300, inner);
    var space = Math.max(0, inner - doorW - mL - mR - gL - gR);
    var sLW = hasL ? (hasR ? space / 2 : space) : 0;
    var sRW = hasR ? (hasL ? space / 2 : space) : 0;
    var xSL = lf, xML = lf + sLW, xDL = xML + mL + gL, xDR = xDL + doorW, xMR = xDR + gR, xSR = xMR + mR;

    function R(xmm, ymm, wmm, hmm, fill, stroke, sw, opacity) {
      if (wmm <= 0 || hmm <= 0) return;
      var s = { t:'rect', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, fill:fill };
      if (stroke) { s.stroke = stroke; s.sw = sw || 1; }
      if (opacity != null) s.opacity = opacity;
      shapes.push(s);
    }
    function LN(x1, y1, x2, y2, stroke, sw, op) {
      shapes.push({ t:'line', x1:x1*sc, y1:y1*sc, x2:x2*sc, y2:y2*sc, stroke:stroke, sw:sw, opacity:op == null ? 1 : op });
    }
    // 사진: (ax,ay,aw,ah) 넓이에 사진을 깔고 (x,y,w,h)만 보이게 자른다 → 조각이 나뉘어도 결이 이어진다
    function PH(src, ax, ay, aw, ah, x, y, w, h) {
      if (w <= 0 || h <= 0) return;
      if (!src) { R(x, y, w, h, '#5a4a3a'); return; }
      shapes.push({ t:'photo', x:ax*sc, y:ay*sc, w:aw*sc, h:ah*sc,
                    clipX:x*sc, clipW:w*sc, clipY:y*sc, clipH:h*sc, src:src });
    }
    function srcOf(fill) { return fill === 'point' ? POINT_SRC : (fill === 'ds' ? DS_SRC : panelSrc); }

    // 판넬 넓이(px,py,pw,ph)를 손잡이 쪽부터 세로 조각(cols)으로 나눠 그린다
    //  cols: [{w:200, fill:'point'|'panel'|'ds', rows:n, planks:n, ribbed:true} | {flex:true, ...}]
    function drawCols(cols, px, py, pw, ph, fromLeft) {
      var j = G.joint, fixed = 0, nFlex = 0, i;
      for (i = 0; i < cols.length; i++) { if (cols[i].flex) nFlex++; else fixed += cols[i].w; }
      var flexW = nFlex ? Math.max(40, (pw - fixed - j * (cols.length - 1)) / nFlex) : 0;
      var pos = 0, out = [];
      for (i = 0; i < cols.length; i++) {
        var c = cols[i], w = c.flex ? flexW : c.w;
        if (pos + w > pw) w = Math.max(0, pw - pos);
        var x = fromLeft ? (px + pos) : (px + pw - pos - w);
        var src = srcOf(c.fill);
        if (c.fill === 'panel') PH(src, px, py, pw, ph, x, py, w, ph);
        else PH(src, x, py, w, ph, x, py, w, ph);
        var k;
        if (c.ribbed) {
          for (k = 12; k < w; k += 12) LN(x + k, py, x + k, py + ph, '#3a3a40', 0.5, 0.55);
        }
        if (c.rows > 1) {
          var rh = (ph - j * (c.rows - 1)) / c.rows;
          for (k = 1; k < c.rows; k++) R(x, py + k * rh + (k - 1) * j, w, j, JNT);
        }
        if (c.planks > 1) {
          var pwk = (w - j * (c.planks - 1)) / c.planks;
          for (k = 1; k < c.planks; k++) R(x + k * pwk + (k - 1) * j, py, j, ph, JNT);
        }
        out.push({ x:x, w:w });
        if (i < cols.length - 1) {
          var jx = fromLeft ? (x + w) : (x - j);
          R(jx, py, j, ph, JNT);
        }
        pos += w + j;
      }
      return out;
    }

    // 문짝 디자인. 돌려주는 값: 키 가로 중심(mm), 가로 줄 높이(소대에 같은 줄을 긋는 모델용)
    function drawDoorDesign(px, py, pw, ph, fromLeft) {
      var j = G.joint, info = { keyCx: null, hLines: [] };
      var design = M.design, cols = dp.cols, placed, k;
      if (design === 'rg-band') {
        // 가로 3단: 위·아래는 통판, 가운데 단은 키 쪽 조각(다크서스) + 나머지
        var mid = Math.min(dp.midH || 1300, ph * 0.62);
        var top = (ph - mid - 2 * j) / 2;
        PH(panelSrc, px, py, pw, ph, px, py, pw, top);
        PH(panelSrc, px, py, pw, ph, px, py + top + mid + 2 * j, pw, top);
        R(px, py + top, pw, j, JNT);
        R(px, py + top + j + mid, pw, j, JNT);
        placed = drawCols(cols, px, py + top + j, pw, mid, fromLeft);
        info.hLines = [py + top, py + top + j + mid];
      } else if (cols && cols.length) {
        placed = drawCols(cols, px, py, pw, ph, fromLeft);
        if (dp.sideRows > 1) {
          var rh = (ph - j * (dp.sideRows - 1)) / dp.sideRows;
          for (k = 1; k < dp.sideRows; k++) info.hLines.push(py + k * rh + (k - 1) * j);
        }
      } else {
        PH(panelSrc, px, py, pw, ph, px, py, pw, ph);
        placed = [{ x:px, w:pw }];
      }
      var keyOff = dp.keyCx || (cols && cols.length && !cols[0].flex ? cols[0].w / 2 : 100);
      info.keyCx = fromLeft ? (px + keyOff) : (px + pw - keyOff);

      if (dp.silverLine && placed.length > 1) {
        // R702: 키 쪽 조각과 본판 사이 은색 줄 (위 17% · 아래 20% 띄움 — 카달로그 그림 비율)
        var sx = fromLeft ? (placed[0].x + placed[0].w) : (placed[0].x - j);
        R(sx, py + ph * 0.17, j, ph * 0.63, '#c9ccd0');
      }
      if (dp.goldBar && placed.length > 1) {
        // R731: 검은 띠 위 금색 손잡이 모양 줄 (긴 줄 1 + 짧은 줄 2 — 카달로그 그림 비율)
        var gcx = placed[1].x + placed[1].w / 2;
        R(gcx - 3, py + ph * 0.30, 6, ph * 0.37, '#c9a45c');
        R(gcx - 22, py + ph * 0.445, 5, ph * 0.09, '#c9a45c');
        R(gcx + 17, py + ph * 0.445, 5, ph * 0.09, '#c9a45c');
      }
      return info;
    }

    // ── 1. 바탕 ──
    R(0, 0, fw, fh, BLK);

    // ── 2. 문틀 ──
    R(0, 0, lf, fh, 'almV');
    R(fw - rf, 0, rf, fh, 'almV');
    if (!hasFix) {
      R(lf, 0, inner, G.topFr, 'almH');
    } else {
      R(lf, 0, inner, G.capFr, 'almH');
      R(lf, yBar, inner, G.topFr, 'almH');
    }
    // 문틀 단(계단 모양) 선
    var stepC = '#2c2c33';
    LN(lf * 0.35, 0, lf * 0.35, fh, stepC, 0.6, 0.9);
    LN(lf * 0.72, 0, lf * 0.72, fh, stepC, 0.6, 0.7);
    LN(fw - rf * 0.35, 0, fw - rf * 0.35, fh, stepC, 0.6, 0.9);
    LN(fw - rf * 0.72, 0, fw - rf * 0.72, fh, stepC, 0.6, 0.7);
    var yb0 = hasFix ? yBar : 0;
    LN(lf * 0.35, yb0 + G.topFr * 0.30, fw - rf * 0.35, yb0 + G.topFr * 0.30, stepC, 0.6, 0.9);
    LN(lf * 0.72, yb0 + G.topFr * 0.62, fw - rf * 0.72, yb0 + G.topFr * 0.62, stepC, 0.6, 0.7);
    if (hasFix) LN(lf * 0.35, G.capFr * 0.45, fw - rf * 0.35, G.capFr * 0.45, stepC, 0.6, 0.9);

    // ── 3. 문짝 ──
    R(xDL, yTop, doorW, doorH, LEAF);
    R(xDL, yTop, doorW, doorH, 'none', '#000000', 1.2);
    var px = xDL + G.leaf, py = yTop + G.leaf, pw = doorW - 2 * G.leaf, ph = doorH - 2 * G.leaf;
    var info = drawDoorDesign(px, py, pw, ph, keyLeft);
    R(px, py, pw, ph, 'none', '#000000', 0.8, 0.8);

    // ── 4. 전자키 높이(문틀 바닥에서 1000) ──
    var keyCy = fh - 1000;

    // R701: 키 둘레 검은 반달 모양(문짝 판 가장자리에서 시작)
    if (M.design === 'rg-dshape') {
      var dW = Math.min(dp.dW || 200, pw * 0.5), dH = Math.min(dp.dH || 1100, ph * 0.8);
      var dT = Math.max(py + 20, Math.min(keyCy - dH / 2, py + ph - dH - 20)), dB = dT + dH;
      var x0 = keyLeft ? px : (px + pw), x1 = keyLeft ? (px + dW) : (px + pw - dW);
      var rr = dW * sc, sw1 = keyLeft ? 1 : 0;
      shapes.push({ t:'path', fill:'#0e0e10', stroke:'#000000', sw:0.5,
        d: 'M' + (x0*sc) + ',' + (dT*sc) +
           ' A' + rr + ',' + rr + ' 0 0 ' + sw1 + ' ' + (x1*sc) + ',' + ((dT*sc) + rr) +
           ' L' + (x1*sc) + ',' + ((dB*sc) - rr) +
           ' A' + rr + ',' + rr + ' 0 0 ' + sw1 + ' ' + (x0*sc) + ',' + (dB*sc) + ' Z' });
    }

    // ── 5. 소대 ──
    function drawSide(x, w) {
      if (w <= 0) return;
      var sideSrc = (dp.sideFill === 'point') ? POINT_SRC : panelSrc;   // R721~723: 소대는 블랙 판(카달로그 그림)
      if (isOpen) {
        // 소대개폐: 작은 문짝(테두리 37)
        R(x, yTop, w, doorH, LEAF);
        R(x, yTop, w, doorH, 'none', '#000000', 1.2);
        var ox = x + G.leaf, ow = w - 2 * G.leaf;
        if (ow > 0) {
          if (state.material === 'glass') R(ox, py, ow, ph, 'glass', '#000000', 1);
          else { PH(sideSrc, ox, py, ow, ph, ox, py, ow, ph); R(ox, py, ow, ph, 'none', '#000000', 0.8, 0.8); }
          info.hLines.forEach(function (ly) { if (state.material !== 'glass') R(ox, ly, ow, G.joint, JNT); });
        }
        return;
      }
      R(x, yTop, w, doorH, LEAF);
      var sx = x + G.slBX, sy = yTop + G.slBY, sw2 = w - 2 * G.slBX, sh = doorH - 2 * G.slBY;
      if (sw2 <= 0 || sh <= 0) return;
      if (state.material === 'glass') {
        R(sx, sy, sw2, sh, 'glass', '#000000', 1);
      } else {
        PH(sideSrc, sx, sy, sw2, sh, sx, sy, sw2, sh);
        R(sx, sy, sw2, sh, 'none', '#000000', 0.8, 0.8);
        info.hLines.forEach(function (ly) { if (ly > sy && ly < sy + sh) R(sx, ly, sw2, G.joint, JNT); });
      }
    }
    drawSide(xSL, sLW);
    drawSide(xSR, sRW);

    // ── 6. 소대 기둥 ──
    if (mL > 0) { R(xML, yTop, mL, doorH, 'almV'); LN(xML + mL * 0.5, yTop, xML + mL * 0.5, yBot, stepC, 0.5, 0.7); }
    if (mR > 0) { R(xMR, yTop, mR, doorH, 'almV'); LN(xMR + mR * 0.5, yTop, xMR + mR * 0.5, yBot, stepC, 0.5, 0.7); }

    // ── 7. 남마 ──
    if (hasFix && fixH > 0) {
      R(lf, yFix, inner, fixH, LEAF);
      var fx = lf + G.fixB, fy = yFix + G.fixB, fwid = inner - 2 * G.fixB, fhei = fixH - 2 * G.fixB;
      if (fwid > 0 && fhei > 0) {
        if (state.fixMat === 'glass') R(fx, fy, fwid, fhei, 'glass', '#000000', 1);
        else { PH(panelSrc, fx, fy, fwid, fhei, fx, fy, fwid, fhei); R(fx, fy, fwid, fhei, 'none', '#000000', 0.8, 0.8); }
      }
    }

    // ── 8. 문지방 ──
    R(lf, yBot, inner, G.btm, SLV);
    R(lf, yBot, inner, G.btm, 'none', '#000000', 1);

    // ── 9. 경첩(3개) — 위에서 240·640, 아래에서 180 (카달로그 그림 비율) ──
    var hW = 14, hH = 120;
    var hEdges = [keyLeft ? { x: xDR - 3 } : { x: xDL - hW + 3 }];
    if (isOpen) hEdges.push(keyLeft ? { x: xSL - hW + 3 } : { x: xSR + sRW - 3 });
    hEdges.forEach(function (e) {
      [yTop + 240, yTop + 640, yBot - 180].forEach(function (cy) {
        R(e.x, cy - hH / 2, hW, hH, '#1b1b1f', '#000000', 0.5);
        LN(e.x, cy, e.x + hW, cy, '#3a3a40', 0.5, 0.8);
      });
    });

    // ── 10. 전자키 ──
    var keyData = null;
    if (data.keys && state.keyId) {
      for (var ki = 0; ki < data.keys.length; ki++) if (data.keys[ki].id === state.keyId) keyData = data.keys[ki];
    }
    var keyW = (keyData && keyData.w) ? keyData.w : 83;
    var keyH = (keyData && keyData.h) ? keyData.h : 345;
    var keyX = info.keyCx - keyW / 2, keyY = keyCy - keyH / 2;
    if (keyData && keyData.image) {
      shapes.push({ t:'image', x:keyX*sc, y:keyY*sc, w:keyW*sc, h:keyH*sc, href:keyData.image });
    } else {
      R(keyX, keyY, keyW, keyH, '#1a1a1a', '#444444', 0.5);
    }

    // ── 11. 외곽 ──
    shapes.push({ t:'rect', x:0, y:0, w:VW, h:VH, fill:'none', stroke:'#000000', sw:1.5 });

    return {
      width: VW, height: VH, shapes: shapes,
      meta: {
        doorW: Math.round(doorW), doorH: Math.round(doorH),
        frameW: Math.round(fw), frameH: Math.round(fh),
        sideW: Math.round(Math.max(sLW, sRW)),
        nSide: (sLW > 0 ? 1 : 0) + (sRW > 0 ? 1 : 0),
        fixMM: Math.round(fixH)
      }
    };
  }

  // ═══════════════════════════════════════════
  //  나인도어 빌더 (2026-11-23 시안, 비단열)
  //  치수 출처: 나인도어 작업지시서 ver(251222) 엑셀 '비단열' 시트
  //   - 문짝 가로 = 프레임 가로 − 130(소대 없음) / 입력값(소대 있음, 기본 960)          … L7
  //   - 문짝 세로 = 프레임 세로 − 161 (문지방 35 + 여유 7 + 통바 86 + ㄷ자 3 + 뚜껑 30)  … M7·AI3
  //   - 프레임바 45, 통바·문지방 = 가로 − 90, 소대 기둥바 50                             … T16·M10·T20
  //   - 외소대 판 = 가로 − 1082, 양소대 판 = (가로 − 1085)/2 + 8                          … M24·O24
  //   - 소대개폐 문짝 = 가로 − 90 − 문 − 15                                              … M30
  //   - 전면판 = 문짝 − 38 (가로), 문짝 세로 − 5                                          … BQ11·BT11
  //   - 문 유리 세로 = 문짝 세로 − 287, 소대 유리 가로 = 소대 판 − 101                    … C13·M26
  //   - 남마 판 세로 = 남마포함높이 − 세로 − 5                                           … N34
  //   - 모델별 전면판 나눔(키 쪽 240, 가로 3단 등)                                       … AS~BB 모델 표
  //  경첩은 매립형 피봇힌지라 그리지 않는다(40호 카달로그 61쪽).
  // ═══════════════════════════════════════════
  function buildNine(state, data, M, panelSrc) {
    var shapes = [];
    var G = {
      sideFr: 65,     // 문짝 옆 틀이 보이는 폭 = 프레임바 45 + 날개 20  (문 = 가로 − 130)
      sideFrSL: 45,   // 소대 옆 틀 = 프레임바 45
      topFr: 119,     // 문짝 위 틀 = 뚜껑 30 + 통바 86 + ㄷ자 3
      btm: 42,        // 문지방 35 + 여유 7
      mull: 40,       // 소대 기둥(50)이 보이는 폭 — 가정
      leafX: 19,      // 문짝 테두리(전면판 = 문짝 − 38)
      leafY: 8,       // 문짝 위·아래 테두리(실제 2.5 — 그림에서는 보이게 8)
      slBX: 8,        // 소대 판 좌우 테두리(그림용)
      slBY: 14,       // 소대 판 상하 테두리(그림용)
      capFr: 30,      // 남마가 있을 때 맨 위 뚜껑
      fixBar: 89,     // 남마와 문 사이 가로대(통바 86 + ㄷ자 3)
      fixB: 14,       // 남마 판 테두리(그림용)
      joint: 6,       // 판넬 사이 줄(실제 틈 2 — 그림에서는 보이게 6)
      openGap: 15,    // 소대개폐: 문짝과 소대 문짝 사이
      glassCut: 287,  // 문 유리 세로 = 문짝 세로 − 287
      sideGlassCut: 101 // 소대 유리 가로 = 소대 판 − 101
    };
    var dp = M.designParams || {};

    var fw = clamp(state.fw, 500, 5000, 1240);
    var fh = clamp(state.fh, 1000, 4000, 2200);
    var dw = clamp(state.dw, 200, 3000, 960);
    var VW = 400, sc = VW / fw, VH = fh * sc;
    var BLK = '#0c0c0d', SLV = '#b9bbbe', LEAF = '#17130f', JNT = '#070708', STS = '#c3c6ca';
    function colorSrc(folder, code) { return '/ref/color/' + encodeURIComponent(folder) + '/' + encodeURIComponent(code) + '.jpg'; }
    var POINT_SRC = colorSrc(dp.pointFolder || '복합판넬', dp.pointColor || '블랙');
    var DS_SRC = colorSrc('강판', 'DS');

    var keyLeft = (state.hinge !== 'L');
    var isOpen = (state.sideType === 'open');
    var hasL = (state.glass === 'L' || state.glass === 2);
    var hasR = (state.glass === 'R' || state.glass === 2);
    if (isOpen) { hasL = keyLeft; hasR = !keyLeft; }   // 소대개폐: 손잡이 쪽 소대가 열린다

    // ── 수직 ──
    var hasFix = state.fix === true || state.fix === 'true';
    var dh = clamp(state.dh, 500, 3900, 0);
    var yTop, doorH, yBar = 0, yFix = 0, fixH = 0;
    if (!hasFix) {
      yTop  = G.topFr;
      doorH = fh - G.topFr - G.btm;
    } else {
      var maxDh = fh - G.btm - G.fixBar - G.capFr - 100;
      doorH = (dh >= 500 && dh <= maxDh) ? dh : Math.max(500, fh - G.btm - G.fixBar - G.capFr - 300);
      yTop  = fh - G.btm - doorH;
      yBar  = yTop - G.fixBar;
      yFix  = G.capFr;
      fixH  = Math.max(0, yBar - G.capFr);
    }
    var yBot = yTop + doorH;

    // ── 수평 ──
    var lf = (hasL || isOpen) ? G.sideFrSL : G.sideFr;   // 소대개폐: 양쪽 다 프레임바 45(엑셀 M30 = 가로 − 90 − 문 − 15)
    var rf = (hasR || isOpen) ? G.sideFrSL : G.sideFr;
    var inner = fw - lf - rf;
    var mL = (hasL && !isOpen) ? G.mull : 0, mR = (hasR && !isOpen) ? G.mull : 0;
    var gL = (hasL && isOpen) ? G.openGap : 0, gR = (hasR && isOpen) ? G.openGap : 0;
    var nSide = (hasL ? 1 : 0) + (hasR ? 1 : 0);
    var doorW = nSide ? Math.min(dw, inner - mL - mR - gL - gR - 60 * nSide) : inner;
    if (doorW < 300) doorW = Math.min(300, inner);
    var space = Math.max(0, inner - doorW - mL - mR - gL - gR);
    var sLW = hasL ? (hasR ? space / 2 : space) : 0;
    var sRW = hasR ? (hasL ? space / 2 : space) : 0;
    var xSL = lf, xML = lf + sLW, xDL = xML + mL + gL, xDR = xDL + doorW, xMR = xDR + gR, xSR = xMR + mR;

    function R(xmm, ymm, wmm, hmm, fill, stroke, sw, opacity) {
      if (wmm <= 0 || hmm <= 0) return;
      var s = { t:'rect', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, fill:fill };
      if (stroke) { s.stroke = stroke; s.sw = sw || 1; }
      if (opacity != null) s.opacity = opacity;
      shapes.push(s);
    }
    function LN(x1, y1, x2, y2, stroke, sw, op) {
      shapes.push({ t:'line', x1:x1*sc, y1:y1*sc, x2:x2*sc, y2:y2*sc, stroke:stroke, sw:sw, opacity:op == null ? 1 : op });
    }
    // 사진: (ax,ay,aw,ah) 넓이에 사진을 깔고 (x,y,w,h)만 보이게 자른다 → 조각이 나뉘어도 결이 이어진다
    function PH(src, ax, ay, aw, ah, x, y, w, h) {
      if (w <= 0 || h <= 0) return;
      if (!src) { R(x, y, w, h, '#5a4a3a'); return; }
      shapes.push({ t:'photo', x:ax*sc, y:ay*sc, w:aw*sc, h:ah*sc,
                    clipX:x*sc, clipW:w*sc, clipY:y*sc, clipH:h*sc, src:src });
    }
    function srcOf(fill) { return fill === 'point' ? POINT_SRC : (fill === 'ds' ? DS_SRC : panelSrc); }

    // 단조 무늬(N264): 유리 위 작은 네모들 — 카달로그 그림을 흉내 낸 것
    function deco(x, y, w, h) {
      R(x, y, w, h, '#101012');
      var cols = 3, cw = w / cols, yy = y + 18, i = 0;
      while (yy < y + h - 30) {
        var c = Math.floor(rnd(7, i, 3) * cols), bh = 40 + Math.floor(rnd(11, i, 5) * 4) * 30;
        if (yy + bh > y + h - 12) bh = y + h - 12 - yy;
        if (bh > 14) R(x + c * cw + cw * 0.18, yy, cw * 0.64, bh, '#9a9da1', '#000000', 0.4, 0.9);
        var c2 = (c + 1 + Math.floor(rnd(13, i, 9) * 2)) % cols, bh2 = 30 + Math.floor(rnd(17, i, 2) * 3) * 25;
        if (rnd(19, i, 4) > 0.35 && yy + 20 + bh2 < y + h - 12) R(x + c2 * cw + cw * 0.18, yy + 20, cw * 0.64, bh2, '#9a9da1', '#000000', 0.4, 0.9);
        yy += bh * 0.62 + 26; i++;
      }
    }
    // 세로 유리 띠: 검은 바탕 가운데에 유리(위·아래를 띄운다)
    function slit(x, y, w, h, glassW, isDeco) {
      R(x, y, w, h, '#0e0e10');
      var gh = Math.max(200, (h + 2 * G.leafY) - G.glassCut);   // 문짝 세로 − 287
      if (gh > h - 40) gh = h - 40;
      var gw = Math.min(glassW, w - 10), gx = x + (w - gw) / 2, gy = y + (h - gh) / 2;
      if (isDeco) deco(gx, gy, gw, gh);
      else { R(gx, gy, gw, gh, '#b3b6b9', '#000000', 0.8); LN(gx + gw * 0.3, gy, gx + gw * 0.3, gy + gh, '#ffffff', 0.5, 0.35); }   // 불투명 유리(카달로그 그림 색)
    }

    // 판넬 넓이(px,py,pw,ph)를 손잡이 쪽부터 세로 조각(cols)으로 나눠 그린다
    //  cols: [{w:240, fill:'point'|'panel'|'ds', rows:n} | {flex:true,...} | {w:90, slit:60} | {w:240, deco:true}]
    function drawCols(cols, px, py, pw, ph, fromLeft) {
      var j = G.joint, fixed = 0, nFlex = 0, i;
      for (i = 0; i < cols.length; i++) { if (cols[i].flex) nFlex++; else fixed += cols[i].w; }
      var flexW = nFlex ? Math.max(40, (pw - fixed - j * (cols.length - 1)) / nFlex) : 0;
      var pos = 0, out = [];
      for (i = 0; i < cols.length; i++) {
        var c = cols[i], w = c.flex ? flexW : c.w;
        if (pos + w > pw) w = Math.max(0, pw - pos);
        var x = fromLeft ? (px + pos) : (px + pw - pos - w);
        if (c.slit || c.deco) {
          slit(x, py, w, ph, c.deco ? (w - 20) : c.slit, !!c.deco);
        } else {
          var src = srcOf(c.fill);
          if (c.fill === 'panel') PH(src, px, py, pw, ph, x, py, w, ph);
          else PH(src, x, py, w, ph, x, py, w, ph);
          if (c.rows > 1) {
            var rh = (ph - j * (c.rows - 1)) / c.rows, k;
            for (k = 1; k < c.rows; k++) R(x, py + k * rh + (k - 1) * j, w, j, JNT);
          }
        }
        out.push({ x:x, w:w });
        if (i < cols.length - 1) R(fromLeft ? (x + w) : (x - j), py, j, ph, JNT);
        pos += w + j;
      }
      return out;
    }

    // 가로 단(rows): 위·아래는 같은 높이로 늘어나고 가운데 단(midH)은 고정. bar > 0이면 단 사이에 스테인리스 띠
    //  돌려주는 값: [{y,h,fill}] — 소대에도 같은 단을 그린다
    function rowBands(py, ph) {
      var j = G.joint, bar = dp.bar || 0, mid = Math.min(dp.midH || 500, ph * 0.4);
      var sep = bar ? bar : j;
      var side = (ph - mid - 2 * sep) / 2;
      return [
        { y: py, h: side, fill: 'panel' },
        { y: py + side, h: sep, fill: bar ? 'bar' : 'joint' },
        { y: py + side + sep, h: mid, fill: dp.midFill || 'panel' },
        { y: py + side + sep + mid, h: sep, fill: bar ? 'bar' : 'joint' },
        { y: py + side + 2 * sep + mid, h: side, fill: 'panel' }
      ];
    }
    function drawBands(bands, x, w, ax, aw, py, ph) {
      bands.forEach(function (b) {
        if (b.y + b.h <= py || b.y >= py + ph) return;
        var y0 = Math.max(b.y, py), h0 = Math.min(b.y + b.h, py + ph) - y0;
        if (b.fill === 'bar') { R(x, y0, w, h0, STS, '#000000', 0.5); LN(x, y0 + h0 * 0.35, x + w, y0 + h0 * 0.35, '#ffffff', 0.6, 0.55); }
        else if (b.fill === 'joint') R(x, y0, w, h0, JNT);
        else if (b.fill === 'point') PH(POINT_SRC, ax, b.y, aw, b.h, x, y0, w, h0);
        else PH(panelSrc, ax, py, aw, ph, x, y0, w, h0);
      });
    }

    // ── 1. 바탕 ──
    R(0, 0, fw, fh, BLK);

    // ── 2. 문틀 ──
    R(0, 0, lf, fh, 'almV');
    R(fw - rf, 0, rf, fh, 'almV');
    if (!hasFix) {
      R(lf, 0, inner, G.topFr, 'almH');
    } else {
      R(lf, 0, inner, G.capFr, 'almH');
      R(lf, yBar, inner, G.fixBar, 'almH');
    }
    // 문틀 단(뚜껑 30 → 프레임 → 날개) 선
    var stepC = '#3a2f2a';
    var cap = G.capFr;
    LN(cap * 0.45, 0, cap * 0.45, fh, stepC, 0.6, 0.9);
    LN(fw - cap * 0.45, 0, fw - cap * 0.45, fh, stepC, 0.6, 0.9);
    LN(cap * 0.45, cap * 0.45, fw - cap * 0.45, cap * 0.45, stepC, 0.6, 0.9);
    if (!hasL) LN(45, yTop - 20, 45, yBot, stepC, 0.6, 0.7);
    if (!hasR) LN(fw - 45, yTop - 20, fw - 45, yBot, stepC, 0.6, 0.7);
    var yb0 = hasFix ? yBar : 0, tf = hasFix ? G.fixBar : G.topFr;
    LN(lf * 0.7, yb0 + tf - 20, fw - rf * 0.7, yb0 + tf - 20, stepC, 0.6, 0.7);
    if (!hasFix) LN(cap, cap + 22, fw - cap, cap + 22, stepC, 0.5, 0.5);

    // ── 3. 문짝 ──
    R(xDL, yTop, doorW, doorH, LEAF);
    R(xDL, yTop, doorW, doorH, 'none', '#000000', 1.2);
    var px = xDL + G.leafX, py = yTop + G.leafY, pw = doorW - 2 * G.leafX, ph = doorH - 2 * G.leafY;
    var bands = null, placed, keyOff;
    if (M.design === 'nn-rows') {
      bands = rowBands(py, ph);
      drawBands(bands, px, pw, px, pw, py, ph);
      keyOff = dp.keyCx || 120;
    } else if (dp.cols && dp.cols.length) {
      placed = drawCols(dp.cols, px, py, pw, ph, keyLeft);
      keyOff = dp.keyCx || (!dp.cols[0].flex ? dp.cols[0].w / 2 : 120);
    } else {
      PH(panelSrc, px, py, pw, ph, px, py, pw, ph);
      keyOff = dp.keyCx || 120;
    }
    R(px, py, pw, ph, 'none', '#000000', 0.8, 0.8);
    var keyCx = keyLeft ? (px + keyOff) : (px + pw - keyOff);

    // 소대에 같이 긋는 가로 줄(문짝이 가로로 나뉜 모델)
    var hLines = [];
    if (dp.sideRows > 1) {
      var rh2 = (ph - G.joint * (dp.sideRows - 1)) / dp.sideRows;
      for (var k2 = 1; k2 < dp.sideRows; k2++) hLines.push(py + k2 * rh2 + (k2 - 1) * G.joint);
    }

    // ── 4. 소대 ──
    function sidePanel(sx, sy, sw2, sh) {
      // 판(또는 문짝과 같은 가로 단) + 유리면 가운데 좁은 유리(소대 판 − 101)
      if (bands) drawBands(bands, sx, sw2, sx, sw2, sy, sh);
      else {
        PH((dp.sideFill === 'point') ? POINT_SRC : panelSrc, sx, sy, sw2, sh, sx, sy, sw2, sh);
        hLines.forEach(function (ly) { if (ly > sy && ly < sy + sh) R(sx, ly, sw2, G.joint, JNT); });
      }
      if (state.material === 'glass') {
        var gw = sw2 + 2 * G.slBX + 18 - G.sideGlassCut;     // 소대 판(보이는 폭 + 물림) − 101
        if (gw >= 30) {
          var gh = Math.max(200, sh - 285), gx = sx + (sw2 - gw) / 2, gy = sy + (sh - gh) / 2;
          R(gx - 6, gy - 6, gw + 12, gh + 12, '#0e0e10');
          R(gx, gy, gw, gh, 'glass', '#000000', 0.8);
        }
      }
      R(sx, sy, sw2, sh, 'none', '#000000', 0.8, 0.8);
    }
    function drawSide(x, w) {
      if (w <= 0) return;
      R(x, yTop, w, doorH, LEAF);
      if (isOpen) {
        R(x, yTop, w, doorH, 'none', '#000000', 1.2);
        if (w - 2 * G.leafX > 0) sidePanel(x + G.leafX, py, w - 2 * G.leafX, ph);
        return;
      }
      if (w - 2 * G.slBX > 0 && doorH - 2 * G.slBY > 0) sidePanel(x + G.slBX, yTop + G.slBY, w - 2 * G.slBX, doorH - 2 * G.slBY);
    }
    drawSide(xSL, sLW);
    drawSide(xSR, sRW);

    // ── 5. 소대 기둥 ──
    if (mL > 0) { R(xML, yTop, mL, doorH, 'almV'); LN(xML + mL * 0.5, yTop, xML + mL * 0.5, yBot, stepC, 0.5, 0.7); }
    if (mR > 0) { R(xMR, yTop, mR, doorH, 'almV'); LN(xMR + mR * 0.5, yTop, xMR + mR * 0.5, yBot, stepC, 0.5, 0.7); }

    // ── 6. 남마 ──
    if (hasFix && fixH > 0) {
      R(lf, yFix, inner, fixH, LEAF);
      var fx = lf + G.fixB, fy = yFix + G.fixB, fwid = inner - 2 * G.fixB, fhei = fixH - 2 * G.fixB;
      if (fwid > 0 && fhei > 0) {
        if (state.fixMat === 'glass') R(fx, fy, fwid, fhei, 'glass', '#000000', 1);
        else { PH(panelSrc, fx, fy, fwid, fhei, fx, fy, fwid, fhei); R(fx, fy, fwid, fhei, 'none', '#000000', 0.8, 0.8); }
      }
    }

    // ── 7. 문지방(은색) ──
    R(lf, yBot, inner, G.btm, SLV);
    R(lf, yBot, inner, G.btm, 'none', '#000000', 1);

    // ── 8. 전자키 — 기본은 문틀 바닥에서 1000(가정), 모델 표에 키높이가 있으면 그 값 ──
    var keyFromBtm = 1000;
    // 가로 단 모델(N320·N321): 키를 가운데 단의 한가운데에 둔다(카달로그 그림). 작업지시서 키높이(970 등)는 dp.keyHNote에 참고로만 둔다
    var keyCy = bands ? (bands[2].y + bands[2].h / 2) : (fh - keyFromBtm);
    var keyData = null;
    if (data.keys && state.keyId) {
      for (var ki = 0; ki < data.keys.length; ki++) if (data.keys[ki].id === state.keyId) keyData = data.keys[ki];
    }
    var keyW = (keyData && keyData.w) ? keyData.w : 83;
    var keyH = (keyData && keyData.h) ? keyData.h : 345;
    var keyX = keyCx - keyW / 2, keyY = keyCy - keyH / 2;
    if (keyData && keyData.image) {
      shapes.push({ t:'image', x:keyX*sc, y:keyY*sc, w:keyW*sc, h:keyH*sc, href:keyData.image });
    } else {
      R(keyX, keyY, keyW, keyH, '#1a1a1a', '#444444', 0.5);
    }

    // ── 9. 외곽 ──
    shapes.push({ t:'rect', x:0, y:0, w:VW, h:VH, fill:'none', stroke:'#000000', sw:1.5 });

    // 소대 판 크기(엑셀 값) — 화면 아래 글에 쓰는 값
    var sideMM = 0;
    if (isOpen) sideMM = Math.max(sLW, sRW);
    else if (nSide === 1) sideMM = fw - doorW - 122;          // 가로 − 1082 (문 960 기준)
    else if (nSide === 2) sideMM = (fw - doorW - 125) / 2 + 8; // (가로 − 1085)/2 + 8
    return {
      width: VW, height: VH, shapes: shapes,
      meta: {
        doorW: Math.round(doorW), doorH: Math.round(doorH),
        frameW: Math.round(fw), frameH: Math.round(fh),
        sideW: Math.round(Math.max(0, sideMM)),
        nSide: (sLW > 0 ? 1 : 0) + (sRW > 0 ? 1 : 0),
        fixMM: Math.round(hasFix ? Math.max(0, fh - (doorH + 161) - 5) : 0)   // 남마 판 세로 = 남마포함높이 − 세로 − 5 (엑셀 N34)
      }
    };
  }

  function buildSub(state, data, M, panelSrc) {
    var shapes = [];
    var C = (data.config && data.config.sub) || {};
    var G = {
      fr: C.frameMM || 30,          // 프레임 보이는 폭(네 변)
      leaf: C.leafBorderMM || 33,   // 문짝 테두리(전면 철판 = 문짝 − 66)
      keyX: C.keyFromEdgeMM || 105, // 문짝 끝에서 손잡이 가운데 — 실물 사진(2026-12-30)에서 잰 근삿값
      hingeH: 140, hingeW: 9        // 경첩 그림 크기 — 실물 사진 근삿값(마디 3개, 블랙)
    };
    var fw = clamp(state.fw, 500, 2000, 900);
    var fh = clamp(state.fh, 1000, 3500, 2100);
    var VW = 400, sc = VW / fw, VH = fh * sc;
    var doorW = fw - 2 * G.fr, doorH = fh - 2 * G.fr;
    var xD = G.fr, yD = G.fr;
    var keyLeft = (state.hinge !== 'L');

    function R(xmm, ymm, wmm, hmm, fill, stroke, sw, opacity) {
      if (wmm <= 0 || hmm <= 0) return;
      var s = { t:'rect', x:xmm*sc, y:ymm*sc, w:wmm*sc, h:hmm*sc, fill:fill };
      if (stroke) { s.stroke = stroke; s.sw = sw || 1; }
      if (opacity != null) s.opacity = opacity;
      shapes.push(s);
    }
    function LN(x1, y1, x2, y2, stroke, sw, op) {
      shapes.push({ t:'line', x1:x1*sc, y1:y1*sc, x2:x2*sc, y2:y2*sc, stroke:stroke, sw:sw, opacity:op == null ? 1 : op });
    }
    function PH(x, y, w, h) {
      if (w <= 0 || h <= 0) return;
      if (!panelSrc) { R(x, y, w, h, '#3a3d42'); return; }
      shapes.push({ t:'photo', x:0, y:0, w:fw*sc, h:fh*sc, clipX:x*sc, clipW:w*sc, clipY:y*sc, clipH:h*sc, src:panelSrc });
    }
    // 둥근 네모·원(mm) — path
    function RR(x, y, w, h, r, fill, stroke, sw, op) {
      x *= sc; y *= sc; w *= sc; h *= sc; r = Math.min(r * sc, w / 2, h / 2);
      var d = 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) +
              'V' + (y + h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + h) +
              'H' + (x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + h - r) +
              'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + 'Z';
      shapes.push({ t:'path', d:d, fill:fill || 'none', stroke:stroke || 'none', sw:sw == null ? 0.6 : sw, opacity:op == null ? 1 : op });
    }
    function CIR(cx, cy, r, fill, stroke, sw) { RR(cx - r, cy - r, 2 * r, 2 * r, r, fill, stroke, sw); }

    // ── 1. 프레임: 프로파일은 항상 블랙(2026-12-30 승훈) ──
    var BLK = '#0c0c0d', STEP = '#3a3a3e';
    R(0, 0, fw, fh, '#1a1a1d');                                   // 바깥 면
    var f1 = G.fr * 0.40, f2 = G.fr * 0.68;                       // 실물: 바깥 면 → 어두운 턱 → 안쪽 단
    R(f1, f1, fw - 2 * f1, fh - 2 * f1, '#040405');               // 어두운 턱(그늘)
    R(f2, f2, fw - 2 * f2, fh - 2 * f2, BLK);                     // 안쪽 단
    R(f1, f1, fw - 2 * f1, fh - 2 * f1, 'none', STEP, 0.4, 0.7);

    // ── 2. 문짝: 테두리(문짝바) + 전면 철판 ──
    R(xD, yD, doorW, doorH, '#17171a');
    R(xD, yD, doorW, doorH, 'none', STEP, 0.8);
    var px = xD + G.leaf, py = yD + G.leaf, pw = doorW - 2 * G.leaf, ph = doorH - 2 * G.leaf;
    PH(px, py, pw, ph);
    var lb = G.leaf * 0.55;                                       // 문짝바 단(실물: 테두리 가운데쯤 한 줄)
    R(xD + lb, yD + lb, doorW - 2 * lb, doorH - 2 * lb, 'none', STEP, 0.4, 0.8);
    R(px, py, pw, ph, 'none', STEP, 0.7, 0.9);

    // ── 3. 경첩 ──
    var nH = (fh <= 2300) ? 2 : 3;
    var hz = (nH === 2) ? [300, doorH - 300] : [300, 600, doorH - 300];
    var hEdge = keyLeft ? (xD + doorW) : xD;
    hz.forEach(function (z) {
      // 실물: 문짝과 프레임 사이 틈에 서는 가는 블랙 경첩(마디 3개)
      var hx = keyLeft ? hEdge : hEdge - G.hingeW, hy = yD + z - G.hingeH / 2;
      R(hx, hy, G.hingeW, G.hingeH, '#2b2b2f', '#6a6a70', 0.4);
      LN(hx, hy + G.hingeH / 3, hx + G.hingeW, hy + G.hingeH / 3, '#8a8a90', 0.4, 0.9);
      LN(hx, hy + G.hingeH * 2 / 3, hx + G.hingeW, hy + G.hingeH * 2 / 3, '#8a8a90', 0.4, 0.9);
    });

    // ── 4. 손잡이 ──
    var kh = parseInt(state.subKeyH, 10);
    var keyFromBtm = (kh >= 300 && kh <= doorH - 300) ? kh : doorH / 2;   // 비우면 센터
    var cx = keyLeft ? (xD + G.keyX) : (xD + doorW - G.keyX);
    var cy = yD + doorH - keyFromBtm;
    var dir = keyLeft ? 1 : -1;               // 레버가 뻗는 쪽(경첩 쪽)
    var MET = '#c9ccd0', DRK = '#141416', EDGE = '#000000';
    function lever(y, len) {                  // 레버: 축에서 경첩 쪽으로
      var x0 = dir > 0 ? cx - 11 : cx - len + 11;
      RR(x0, y - 10, len, 20, 10, MET, EDGE, 0.6);
    }
    var kind = state.keyId || 'sub701';
    if (kind === 'sub타공') {
      CIR(cx, cy, 27, '#050506', '#8a8d91', 0.8);               // 타공 Ø54 — 가정
    } else if (kind === 'sub레버') {
      CIR(cx, cy, 28, MET, EDGE, 0.6); lever(cy, 130);          // 레버 + 로제트
      CIR(cx, cy + 75, 26, MET, EDGE, 0.6);                     // 실린더 로제트
      RR(cx - 4, cy + 65, 8, 20, 3, DRK);
    } else if (kind === 'sub푸시풀') {
      RR(cx - 40, cy - 190, 80, 380, 12, DRK, '#55585c', 0.6);
      RR(cx - 22, cy - 170, 44, 90, 6, '#2a2c30', '#55585c', 0.4);   // 번호판
      RR(cx - 14, cy - 40, 28, 200, 12, MET, EDGE, 0.6);             // 푸시풀 손잡이
    } else {                                                          // sub701: 디지털 도어록
      // 실물 사진(2026-12-30): 은색 테 두른 검은 몸통 76×214(축 위 154 ~ 아래 60), 위쪽 번호판, 아래쪽에 은색 레버
      RR(cx - 38, cy - 154, 76, 214, 14, DRK, MET, 1.4);
      RR(cx - 30, cy - 127, 60, 78, 3, '#050506', '#3a3c40', 0.4);   // 번호판(터치 화면)
      LN(cx - 14, cy - 44, cx - 3, cy - 44, MET, 0.5, 0.9); LN(cx + 3, cy - 44, cx + 14, cy - 44, MET, 0.5, 0.9);
      RR(cx - 9, cy - 34, 18, 14, 3, 'none', MET, 0.5, 0.9);          // 카드 표시
      var lx0 = dir > 0 ? cx - 26 : cx - 96;
      RR(lx0, cy - 12, 122, 24, 4, MET, EDGE, 0.6);                   // 레버: 몸통 안쪽에서 경첩 쪽으로
    }

    // ── 5. 외곽 ──
    shapes.push({ t:'rect', x:0, y:0, w:VW, h:VH, fill:'none', stroke:'#000000', sw:1.5 });

    return {
      width: VW, height: VH, shapes: shapes,
      meta: { doorW: Math.round(doorW), doorH: Math.round(doorH), frameW: Math.round(fw), frameH: Math.round(fh),
              sideW: 0, nSide: 0, fixMM: 0, hinges: nH, keyFromBtm: Math.round(keyFromBtm) }
    };
  }

  return { build: build, FRAME_BLACK: FRAME_BLACK };
});
