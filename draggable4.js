(function() {
const VISUALIZATION_MODES = {
    SOLID: 'solid',
    MARGINS: 'margins',
    CANDIDATE_STRENGTH: 'candidate_strength',
    COMPETITIVENESS: 'competitiveness',
    TURNOUT_CHANGE: 'turnout_change',
    VOTE_SHARE: 'vote_share',
    ISSUE_STANCE: 'issue_stance',
    ISSUE_WEIGHT: 'issue_weight',
    CANDIDATE_ISSUE_ALIGNMENT: 'candidate_issue_alignment',
    TIPPING_POINT: 'tipping_point',
    COALITION_BUILDER: 'coalition_builder',
    CANDIDATE_COMBINER: 'candidate_combiner'
};

   let currentMode = VISUALIZATION_MODES.SOLID;
    let selectedCandidateIndex = 0;
    let candidatePerformanceMode = 'absolute';
    let styleCache = {};
    let isInitialized = false;
    let candidateMaxPercentages = {};
    let stateDataCache = {};
    let selectedIssueIndex = 0;
    let selectedAlignmentCandidateIndex = 0;
    let alignmentComparisonMode = 'single'; 
    let selectedComparisonCandidates = [0, 1, 2, 3];

    let coalitionCandidateIndex = 0;
    let coalitionVoteShare = 0.5;  
    let coalitionMode = 'solid';  
    let coalitionResults = {};
    let candidates = {};

    let combinedCandidateIndex1 = 0;  
    let combinedCandidateIndex2 = 2;
    let combinedCandidateIndex3 = -1; 
    let combinerMode = 'two'; 
    let combinerResults = {};
    let showAverageIssueStance = false;  

    let headToHeadMode = false;
    let headToHeadTeam1Index1 = 0;
    let headToHeadTeam1Index2 = 1;
    let headToHeadTeam2Index1 = 2;
    let headToHeadTeam2Index2 = 3;

    let legendPosition = null; 
    let legendMoved = false;

    let headToHeadResults = {};

    const colorCache = {};
    const stateUpdateQueue = [];
    let animationFrameRequested = false;

    let dragState = {
        isDragging: false,
        currentElement: null,
        startX: 0,
        startY: 0,
        startLeft: 0,
        startTop: 0
    };

function makeDraggable(element, handle = null) {
        const dragHandle = handle || element;

        dragHandle.style.cursor = 'move';

        if (!handle) {
            element.style.borderTop = '3px solid #007acc';
        } else {
            handle.style.background = 'linear-gradient(135deg, #f0f0f0 0%, #e0e0e0 100%)';
            handle.style.borderBottom = '1px solid #ccc';
        }

        function startDrag(e) {
            e.preventDefault();
            e.stopPropagation();

            dragState.isDragging = true;
            dragState.currentElement = element;

            const rect = element.getBoundingClientRect();

            dragState.startX = e.clientX;
            dragState.startY = e.clientY;
            dragState.startLeft = rect.left;
            dragState.startTop = rect.top;

            element.style.position = 'absolute';
            element.style.left = rect.left + 'px';
            element.style.top = rect.top + 'px';
            element.style.right = 'auto';
            element.style.bottom = 'auto';
            element.style.zIndex = '10001'; 
            element.style.opacity = '0.9';

            document.addEventListener('mousemove', drag);
            document.addEventListener('mouseup', stopDrag);

            document.body.style.userSelect = 'none';
        }

        function drag(e) {
            if (!dragState.isDragging || dragState.currentElement !== element) return;

            e.preventDefault();

            const deltaX = e.clientX - dragState.startX;
            const deltaY = e.clientY - dragState.startY;

            const newLeft = dragState.startLeft + deltaX;
            const newTop = dragState.startTop + deltaY;

            const elementRect = element.getBoundingClientRect();
            const maxLeft = window.innerWidth - elementRect.width;
            const maxTop = window.innerHeight - elementRect.height;

            const constrainedLeft = Math.max(0, Math.min(newLeft, maxLeft));
            const constrainedTop = Math.max(0, Math.min(newTop, maxTop));

            element.style.left = constrainedLeft + 'px';
            element.style.top = constrainedTop + 'px';
        }

        function stopDrag(e) {
            if (!dragState.isDragging || dragState.currentElement !== element) return;

            dragState.isDragging = false;
            dragState.currentElement = null;

            element.style.zIndex = '1000';
            element.style.opacity = '1';

            document.removeEventListener('mousemove', drag);
            document.removeEventListener('mouseup', stopDrag);

            document.body.style.userSelect = '';

            if (element.id === 'map_legend') {
                const rect = element.getBoundingClientRect();
                const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
                legendPosition = {
                    left: rect.left,
                    top: rect.top + scrollTop
                };
                legendMoved = true;
            }
        }

        dragHandle.addEventListener('mousedown', startDrag);

        dragHandle.addEventListener('touchstart', function(e) {
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousedown', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            startDrag(mouseEvent);
        });

        document.addEventListener('touchmove', function(e) {
            if (dragState.isDragging && dragState.currentElement === element) {
                const touch = e.touches[0];
                const mouseEvent = new MouseEvent('mousemove', {
                    clientX: touch.clientX,
                    clientY: touch.clientY
                });
                drag(mouseEvent);
                e.preventDefault();
            }
        });

        document.addEventListener('touchend', function(e) {
            if (dragState.isDragging && dragState.currentElement === element) {
                const mouseEvent = new MouseEvent('mouseup', {});
                stopDrag(mouseEvent);
            }
        });
    }

    function hexToRgb(hex) {
        if (colorCache[hex] && colorCache[hex].rgb) {
            return colorCache[hex].rgb;
        }

        hex = hex.replace(/^#/, '');
        const num = parseInt(hex, 16);
        const rgb = [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];

        if (!colorCache[hex]) colorCache[hex] = {};
        colorCache[hex].rgb = rgb;

        return rgb;
    }

    function rgbToHex(r, g, b) {

        r = Math.max(0, Math.min(255, Math.round(r)));
        g = Math.max(0, Math.min(255, Math.round(g)));
        b = Math.max(0, Math.min(255, Math.round(b)));

        const key = `${r},${g},${b}`;

        if (colorCache[key] && colorCache[key].hex) {
            return colorCache[key].hex;
        }

        const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;

        if (!colorCache[key]) colorCache[key] = {};
        colorCache[key].hex = hex;

        return hex;
    }

    function interpolateColor(c1, c2, factor = 0.5) {
        if (factor <= 0) return c1;
        if (factor >= 1) return c2;

        return c1.map((v, i) => Math.round(v + factor * (c2[i] - v)));
    }

    function varyHexColor(hex, variationFrac = 0.05) {
        const rgb = hexToRgb(hex);
        const newRgb = rgb.map(channel => {
            const delta = (Math.random() * 2 - 1) * variationFrac * 255;
            return Math.max(0, Math.min(255, Math.round(channel + delta)));
        });
        return rgbToHex(...newRgb);
    }

    function blendMarginColor(baseColor, margin) {
        const cacheKey = `margin_${baseColor}_${margin.toFixed(4)}`;
        if (colorCache[cacheKey]) return colorCache[cacheKey];

        const baseRGB = hexToRgb(baseColor);
        const whiteRGB = [255, 255, 255];

        let blendFactor;
        if (margin < 0.01) {

            blendFactor = 0.15;
        } else if (margin < 0.05) {

            blendFactor = 0.15 + (margin - 0.01) * 8; 
        } else if (margin < 0.10) {

            blendFactor = 0.47 + (margin - 0.05) * 5; 
        } else if (margin < 0.15) {

            blendFactor = 0.72 + (margin - 0.10) * 3; 
        } else {

            blendFactor = 0.87 + Math.min((margin - 0.15) * 1.3, 0.13); 
        }

        const blendedRGB = interpolateColor(whiteRGB, baseRGB, blendFactor);
        const result = rgbToHex(...blendedRGB);

        colorCache[cacheKey] = result;

        return result;
    }

function blendPerformanceColor(baseColor, percent, candidateData) {
    const cacheKey = `perf_${baseColor}_${percent.toFixed(4)}_${candidateData.max.toFixed(4)}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    const baseRGB = hexToRgb(baseColor);
    const maxPct = candidateData.max;
    const avgPct = candidateData.avg;
    const p90 = candidateData.p90; 
    const p10 = candidateData.p10; 

    const candidatePk = Object.keys(candidateMaxPercentages).find(pk => 
        candidateMaxPercentages[pk] === candidateData
    );
    const hasElectoralVotes = campaignTrail_temp.final_overall_results
        .find(r => r.candidate == candidatePk)?.electoral_votes > 0;

    let targetRGB;
    let intensity;

    if (!hasElectoralVotes || maxPct <= 0.15) {

        const normalizedPct = percent / Math.max(maxPct, 0.001);

        if (normalizedPct > 0.85) {

            targetRGB = baseRGB;
            intensity = 0.9;
        } else if (normalizedPct > 0.70) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 15));
            intensity = 0.75;
        } else if (normalizedPct > 0.55) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 35));
            intensity = 0.60;
        } else if (normalizedPct > 0.40) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 60));
            intensity = 0.45;
        } else if (normalizedPct > 0.25) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 90));
            intensity = 0.35;
        } else if (normalizedPct > 0.10) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 120));
            intensity = 0.25;
        } else {

            targetRGB = baseRGB.map(c => Math.min(255, c + 150));
            intensity = 0.18;
        }
    } else if (maxPct > 0.75 && maxPct - p90 > 0.15) {

        if (percent > p90) {
            targetRGB = baseRGB;
            intensity = 0.95;
        } else if (percent > avgPct) {
            const lightBaseRGB = baseRGB.map(c => Math.min(255, c + 30));
            targetRGB = lightBaseRGB;
            const positionInUpperRange = (percent - avgPct) / (p90 - avgPct);
            intensity = 0.6 + (positionInUpperRange * 0.3);
        } else if (percent > p10) {
            const veryLightRGB = baseRGB.map(c => Math.min(255, c + 80));
            targetRGB = veryLightRGB;
            const positionInLowerRange = (percent - p10) / (avgPct - p10);
            intensity = 0.3 + (positionInLowerRange * 0.25);
        } else {
            const pastelRGB = baseRGB.map(c => Math.min(255, c + 120));
            targetRGB = pastelRGB;
            intensity = 0.2 + (percent / p10) * 0.15;
        }
    } else if (maxPct > 0.40) {

        const normalizedPct = percent / maxPct;

        if (normalizedPct > 0.8) {
            targetRGB = baseRGB;
            intensity = 0.85 + (normalizedPct - 0.8) * 0.75;
        } else if (normalizedPct > 0.6) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 20));
            intensity = 0.7 + (normalizedPct - 0.6) * 0.75;
        } else if (normalizedPct > 0.4) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 50));
            intensity = 0.5 + (normalizedPct - 0.4) * 1.0;
        } else if (normalizedPct > 0.2) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 80));
            intensity = 0.3 + (normalizedPct - 0.2) * 1.0;
        } else {
            targetRGB = baseRGB.map(c => Math.min(255, c + 110));
            intensity = 0.2 + normalizedPct * 0.5;
        }
    } else if (maxPct > 0.15) {

        const normalizedPct = percent / maxPct;
        const exponentialScale = Math.pow(normalizedPct, 0.7);

        if (exponentialScale > 0.7) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 10));
            intensity = 0.7 + (exponentialScale - 0.7) * 0.8;
        } else if (exponentialScale > 0.4) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 40));
            intensity = 0.45 + (exponentialScale - 0.4) * 0.8;
        } else {
            targetRGB = baseRGB.map(c => Math.min(255, c + 80));
            intensity = 0.25 + exponentialScale * 0.5;
        }
    }

    const whiteRGB = [255, 255, 255];
    const blendedRGB = interpolateColor(whiteRGB, targetRGB, intensity);
    const result = rgbToHex(...blendedRGB);

    colorCache[cacheKey] = result;
    return result;
}

function blendRelativePerformanceColor(baseColor, relativePercent, nationalAverage) {
    const cacheKey = `rel_perf_${baseColor}_${relativePercent.toFixed(4)}_${nationalAverage.toFixed(4)}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    const baseRGB = hexToRgb(baseColor);
    let targetRGB;
    let intensity;

    let scalingFactor = 1.0;
    if (nationalAverage < 0.10) { 
        scalingFactor = Math.max(0.1, nationalAverage * 10); 
    }

    const performanceRatio = nationalAverage > 0 ? (relativePercent + nationalAverage) / nationalAverage : 1;

    if (nationalAverage < 0.10) {
        if (performanceRatio > 2.0) {

            targetRGB = baseRGB.map(c => Math.max(0, c - 30));
            intensity = 0.95;
        } else if (performanceRatio > 1.5) {

            targetRGB = baseRGB.map(c => Math.max(0, c - 20));
            intensity = 0.85;
        } else if (performanceRatio > 1.2) {

            targetRGB = baseRGB;
            intensity = 0.75;
        } else if (performanceRatio > 0.8) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 30));
            intensity = 0.60;
        } else if (performanceRatio > 0.5) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 60));
            intensity = 0.45;
        } else if (performanceRatio > 0.2) {

            targetRGB = baseRGB.map(c => Math.min(255, c + 90));
            intensity = 0.30;
        } else {

            targetRGB = baseRGB.map(c => Math.min(255, c + 120));
            intensity = 0.20;
        }
    } else {

        if (relativePercent > 0.15) {
            targetRGB = baseRGB.map(c => Math.max(0, c - 30));
            intensity = 0.95;
        } else if (relativePercent > 0.10) {
            targetRGB = baseRGB.map(c => Math.max(0, c - 20));
            intensity = 0.90;
        } else if (relativePercent > 0.05) {
            targetRGB = baseRGB.map(c => Math.max(0, c - 10));
            intensity = 0.85;
        } else if (relativePercent > 0.02) {
            targetRGB = baseRGB;
            intensity = 0.80;
        } else if (relativePercent > -0.02) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 20));
            intensity = 0.65;
        } else if (relativePercent > -0.05) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 40));
            intensity = 0.50;
        } else if (relativePercent > -0.10) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 70));
            intensity = 0.35;
        } else if (relativePercent > -0.15) {
            targetRGB = baseRGB.map(c => Math.min(255, c + 100));
            intensity = 0.25;
        } else {
            targetRGB = baseRGB.map(c => Math.min(255, c + 130));
            intensity = 0.15;
        }
    }

    const whiteRGB = [255, 255, 255];
    const blendedRGB = interpolateColor(whiteRGB, targetRGB, intensity);
    const result = rgbToHex(...blendedRGB);

    colorCache[cacheKey] = result;
    return result;
}

    function getCompetitivenessColor(margin) {
        const cacheKey = `comp_${margin.toFixed(4)}`;
        if (colorCache[cacheKey]) return colorCache[cacheKey];

        let result;
        if (margin < 0.01) {
            result = "#FF0000"; 
        } else if (margin < 0.025) {
            result = "#FF3300"; 
        } else if (margin < 0.05) {
            result = "#FF6600"; 
        } else if (margin < 0.075) {
            result = "#FF9900"; 
        } else if (margin < 0.10) {
            result = "#FFCC00"; 
        } else if (margin < 0.15) {
            result = "#FFFF00"; 
        } else if (margin < 0.20) {
            result = "#AADD00"; 
        } else if (margin < 0.30) {
            result = "#55BB00"; 
        } else {
            result = "#0000FF"; 
        }

        colorCache[cacheKey] = result;

        return result;
    }

    function getTurnoutChangeColor(changePercent) {
        const cacheKey = `turnout_change_${changePercent.toFixed(2)}`;
        if (colorCache[cacheKey]) return colorCache[cacheKey];

        let result;
        if (changePercent <= -10) {
            result = "#8B0000"; 
        } else if (changePercent <= -7.5) {
            result = "#B22222"; 
        } else if (changePercent <= -5) {
            result = "#FF0000"; 
        } else if (changePercent <= -2.5) {
            result = "#FF6347"; 
        } else if (changePercent <= -1) {
            result = "#FFA07A"; 
        } else if (changePercent < 1) {
            result = "#F5F5F5"; 
        } else if (changePercent < 2.5) {
            result = "#90EE90"; 
        } else if (changePercent < 5) {
            result = "#3CB371"; 
        } else if (changePercent < 7.5) {
            result = "#2E8B57"; 
        } else if (changePercent < 10) {
            result = "#228B22"; 
        } else {
            result = "#006400"; 
        }

        colorCache[cacheKey] = result;

        return result;
    }

function getIssueStanceColor(stanceValue) {
    const cacheKey = `issue_stance_${stanceValue.toFixed(4)}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    let stanceNumber = 7; 

    if (campaignTrail_temp.global_parameter_json && campaignTrail_temp.global_parameter_json[0]) {
        const globalParams = campaignTrail_temp.global_parameter_json[0].fields;

        if (stanceValue <= globalParams.issue_stance_1_max) {
            stanceNumber = 1;
        } else if (stanceValue <= globalParams.issue_stance_2_max) {
            stanceNumber = 2;
        } else if (stanceValue <= globalParams.issue_stance_3_max) {
            stanceNumber = 3;
        } else if (stanceValue <= globalParams.issue_stance_4_max) {
            stanceNumber = 4;
        } else if (stanceValue <= globalParams.issue_stance_5_max) {
            stanceNumber = 5;
        } else if (stanceValue <= globalParams.issue_stance_6_max) {
            stanceNumber = 6;
        }

    } else {

        if (stanceValue <= -0.71) {
            stanceNumber = 1;
        } else if (stanceValue <= -0.42) {
            stanceNumber = 2;
        } else if (stanceValue <= -0.13) {
            stanceNumber = 3;
        } else if (stanceValue <= 0.16) {
            stanceNumber = 4;
        } else if (stanceValue <= 0.45) {
            stanceNumber = 5;
        } else if (stanceValue <= 0.74) {
            stanceNumber = 6;
        }
    }

    const colors = [
        "#8B0000", 
        "#FF0000", 
        "#FF8D1C", 
        "#FFD700", 
        "#32CD32", 
        "#0000FF", 
        "#000080"  
    ];

    const result = colors[stanceNumber - 1];
    colorCache[cacheKey] = result;
    return result;
}

function getStanceNumber(stanceValue) {
    if (campaignTrail_temp.global_parameter_json && campaignTrail_temp.global_parameter_json[0]) {
        const globalParams = campaignTrail_temp.global_parameter_json[0].fields;

        if (stanceValue <= globalParams.issue_stance_1_max) return 1;
        if (stanceValue <= globalParams.issue_stance_2_max) return 2;
        if (stanceValue <= globalParams.issue_stance_3_max) return 3;
        if (stanceValue <= globalParams.issue_stance_4_max) return 4;
        if (stanceValue <= globalParams.issue_stance_5_max) return 5;
        if (stanceValue <= globalParams.issue_stance_6_max) return 6;
        return 7;
    } else {

        if (stanceValue <= -0.71) return 1;
        if (stanceValue <= -0.42) return 2;
        if (stanceValue <= -0.13) return 3;
        if (stanceValue <= 0.16) return 4;
        if (stanceValue <= 0.45) return 5;
        if (stanceValue <= 0.74) return 6;
        return 7;
    }
}

function getIssueWeightColor(weight, issueIndex) {
    const cacheKey = `issue_weight_${weight.toFixed(4)}_${issueIndex}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    const weightRange = getIssueWeightRange(issueIndex);

    if (!weightRange || weightRange.min === weightRange.max || (weightRange.max - weightRange.min) <= 0.15) {

        return getStaticIssueWeightColor(weight);
    }

    const normalizedWeight = (weight - weightRange.min) / (weightRange.max - weightRange.min);

    const lightBlue = [248, 248, 255]; 
    const darkBlue = [0, 0, 205];      

    const blendedRGB = interpolateColor(lightBlue, darkBlue, normalizedWeight);
    const result = rgbToHex(...blendedRGB);

    colorCache[cacheKey] = result;
    return result;
}

function getIssueWeightRange(issueIndex) {
    if (!campaignTrail_temp.issues_json || issueIndex >= campaignTrail_temp.issues_json.length) {
        return null;
    }

    const issue = campaignTrail_temp.issues_json[issueIndex];
    let minWeight = Infinity;
    let maxWeight = -Infinity;
    let hasData = false;

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const stateId = stateResult.state;

        const stateIssueData = campaignTrail_temp.state_issue_score_json?.find(
            sis => sis.fields.state === stateId && sis.fields.issue === issue.pk
        );

        if (stateIssueData) {
            const weight = stateIssueData.fields.weight;
            minWeight = Math.min(minWeight, weight);
            maxWeight = Math.max(maxWeight, weight);
            hasData = true;
        }
    });

    return hasData ? { min: minWeight, max: maxWeight } : null;
}

function getStaticIssueWeightColor(weight) {
    const normalizedWeight = Math.min(weight, 1.0);

    if (normalizedWeight < 0.1) {
        return "#F8F8FF"; 
    } else if (normalizedWeight < 0.25) {
        return "#E6E6FA"; 
    } else if (normalizedWeight < 0.4) {
        return "#B0C4DE"; 
    } else if (normalizedWeight < 0.55) {
        return "#87CEEB"; 
    } else if (normalizedWeight < 0.7) {
        return "#4682B4"; 
    } else if (normalizedWeight < 0.85) {
        return "#1E90FF"; 
    } else {
        return "#0000CD"; 
    }
}
function getAverageIssueStanceColor(averageStance) {
    const cacheKey = `avg_issue_stance_${averageStance.toFixed(4)}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    let stanceNumber = 7; 

    if (campaignTrail_temp.global_parameter_json && campaignTrail_temp.global_parameter_json[0]) {
        const globalParams = campaignTrail_temp.global_parameter_json[0].fields;

        if (averageStance <= globalParams.issue_stance_1_max) {
            stanceNumber = 1;
        } else if (averageStance <= globalParams.issue_stance_2_max) {
            stanceNumber = 2;
        } else if (averageStance <= globalParams.issue_stance_3_max) {
            stanceNumber = 3;
        } else if (averageStance <= globalParams.issue_stance_4_max) {
            stanceNumber = 4;
        } else if (averageStance <= globalParams.issue_stance_5_max) {
            stanceNumber = 5;
        } else if (averageStance <= globalParams.issue_stance_6_max) {
            stanceNumber = 6;
        }
    } else {

        if (averageStance <= -0.71) {
            stanceNumber = 1;
        } else if (averageStance <= -0.42) {
            stanceNumber = 2;
        } else if (averageStance <= -0.13) {
            stanceNumber = 3;
        } else if (averageStance <= 0.16) {
            stanceNumber = 4;
        } else if (averageStance <= 0.45) {
            stanceNumber = 5;
        } else if (averageStance <= 0.74) {
            stanceNumber = 6;
        }
    }

    const colors = [
        "#8B0000", 
        "#FF0000", 
        "#FF8D1C", 
        "#FFD700", 
        "#32CD32", 
        "#0000FF", 
        "#000080"  
    ];

    const result = colors[stanceNumber - 1];
    colorCache[cacheKey] = result;
    return result;
}
function getCandidateIssueAlignment(stateScore, candidateScore) {
    const cacheKey = `alignment_${stateScore.toFixed(4)}_${candidateScore.toFixed(4)}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    const alignment = Math.abs(stateScore - candidateScore);

    let result;
    if (alignment < 0.2) {
        result = "#006400"; 
    } else if (alignment < 0.4) {
        result = "#228B22"; 
    } else if (alignment < 0.6) {
        result = "#32CD32"; 
    } else if (alignment < 0.8) {
        result = "#FFD700"; 
    } else if (alignment < 1.0) {
        result = "#FF8C00"; 
    } else if (alignment < 1.2) {
        result = "#FF4500"; 
    } else {
        result = "#8B0000"; 
    }

    colorCache[cacheKey] = result;
    return result;
}
function getAverageCandidateIssueAlignment(stateAverageScore, candidateAverageScore) {
    const cacheKey = `avg_alignment_${stateAverageScore.toFixed(4)}_${candidateAverageScore.toFixed(4)}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    const alignment = Math.abs(stateAverageScore - candidateAverageScore);

    let result;
    if (alignment < 0.2) {
        result = "#006400"; 
    } else if (alignment < 0.4) {
        result = "#228B22"; 
    } else if (alignment < 0.6) {
        result = "#32CD32"; 
    } else if (alignment < 0.8) {
        result = "#FFD700"; 
    } else if (alignment < 1.0) {
        result = "#FF8C00"; 
    } else if (alignment < 1.2) {
        result = "#FF4500"; 
    } else {
        result = "#8B0000"; 
    }

    colorCache[cacheKey] = result;
    return result;
}

function blendVoteShareColor(baseColor, voteShare) {
    const cacheKey = `voteshare_${baseColor}_${voteShare.toFixed(4)}`;
    if (colorCache[cacheKey]) return colorCache[cacheKey];

    const baseRGB = hexToRgb(baseColor);

    const [r, g, b] = baseRGB.map(c => c / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const diff = max - min;

    let h, s, l;
    l = (max + min) / 2;

    if (diff === 0) {
        h = s = 0; 
    } else {
        s = l > 0.5 ? diff / (2 - max - min) : diff / (max + min);
        switch (max) {
            case r: h = (g - b) / diff + (g < b ? 6 : 0); break;
            case g: h = (b - r) / diff + 2; break;
            case b: h = (r - g) / diff + 4; break;
        }
        h /= 6;
    }

    function hslToRgb(h, s, l) {
        let r, g, b;

        if (s === 0) {
            r = g = b = l; 
        } else {
            const hue2rgb = (p, q, t) => {
                if (t < 0) t += 1;
                if (t > 1) t -= 1;
                if (t < 1/6) return p + (q - p) * 6 * t;
                if (t < 1/2) return q;
                if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
                return p;
            };

            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1/3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1/3);
        }

        return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
    }

    let resultRGB;

    if (voteShare < 0.10) {

        const lightL = 0.97;
        const lightS = Math.min(s * 0.15, 0.1);
        resultRGB = hslToRgb(h, lightS, lightL);
    } else if (voteShare < 0.20) {

        const lightL = 0.95;
        const lightS = Math.min(s * 0.25, 0.2);
        resultRGB = hslToRgb(h, lightS, lightL);
    } else if (voteShare < 0.30) {

        const lightL = 0.92;
        const lightS = Math.min(s * 0.4, 0.35);
        resultRGB = hslToRgb(h, lightS, lightL);
    } else if (voteShare < 0.40) {

        const lightL = 0.88;
        const lightS = Math.min(s * 0.6, 0.5);
        resultRGB = hslToRgb(h, lightS, lightL);
    } else if (voteShare < 0.50) {

        const medL = 0.82;
        const medS = Math.min(s * 0.8, 0.7);
        resultRGB = hslToRgb(h, medS, medL);
    } else if (voteShare < 0.60) {

        const medL = 0.72;
        const medS = Math.min(s * 1.0, 0.85);
        resultRGB = hslToRgb(h, medS, medL);
    } else if (voteShare < 0.70) {

        const strongL = 0.60;
        const strongS = Math.min(s * 1.1, 0.95);
        resultRGB = hslToRgb(h, strongS, strongL);
    } else if (voteShare < 0.80) {

        const strongL = 0.48;
        const strongS = Math.min(s * 1.15, 1.0);
        resultRGB = hslToRgb(h, strongS, strongL);
    } else if (voteShare < 0.90) {

        const darkL = 0.35;
        const darkS = Math.min(s * 1.2, 1.0);
        resultRGB = hslToRgb(h, darkS, darkL);
    } else {

        const darkestL = 0.25;
        const darkestS = Math.min(s * 1.25, 1.0);
        resultRGB = hslToRgb(h, darkestS, darkestL);
    }

    resultRGB = resultRGB.map(c => Math.max(0, Math.min(255, Math.round(c))));

    const result = rgbToHex(...resultRGB);
    colorCache[cacheKey] = result;
    return result;
}

function createVoteShareLegend() {
    const container = document.createElement('div');
    container.style.paddingRight = '5px';

    const topCandidates = getTopCandidates();

    const title = document.createElement('div');
    title.textContent = 'Winner vote share';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    let totalVoteShare = 0;
    let voteShareCount = 0;
    let weakestWin = { share: 1.0, state: '', candidate: null };

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length > 0) {
            const winnerVoteShare = stateResult.result[0].percent;
            const winnerId = stateResult.result[0].candidate;

            totalVoteShare += winnerVoteShare;
            voteShareCount++;

            if (winnerVoteShare < weakestWin.share) {
                weakestWin.share = winnerVoteShare;
                weakestWin.state = stateResult.abbr;
                weakestWin.candidate = winnerId;
            }
        }
    });

    const avgVoteShare = voteShareCount > 0 ? totalVoteShare / voteShareCount : 0;

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';

    if (voteShareCount > 0) {
        const avgPercent = Math.round(avgVoteShare * 100);
        const weakestPercent = Math.round(weakestWin.share * 100);
        let statsText = `Average winner share: ${avgPercent}% | Weakest win: ${weakestWin.state} (${weakestPercent}%)`;
        statsDiv.textContent = statsText;
    } else {
        statsDiv.textContent = 'No results available';
    }

    container.appendChild(statsDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const candidateVoteShares = {};
    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length > 0) {
            const winnerId = stateResult.result[0].candidate;
            const voteShare = stateResult.result[0].percent;

            if (!candidateVoteShares[winnerId]) {
                candidateVoteShares[winnerId] = [];
            }
            candidateVoteShares[winnerId].push(voteShare);
        }
    });

    topCandidates.forEach(({candidate, pk}) => {
        if (!candidateVoteShares[pk] || candidateVoteShares[pk].length === 0) return;

        const nameRow = table.insertRow();
        const nameCell = nameRow.insertCell();
        nameCell.colSpan = 2;
        nameCell.style.paddingTop = '4px';
        nameCell.style.paddingBottom = '2px';

        const colorSpan = document.createElement('span');
        colorSpan.style.display = 'inline-block';
        colorSpan.style.width = '12px';
        colorSpan.style.height = '12px';
        colorSpan.style.backgroundColor = candidate.fields.color_hex;
        colorSpan.style.marginRight = '4px';
        colorSpan.style.border = '1px solid #999';

        nameCell.appendChild(colorSpan);
        nameCell.appendChild(document.createTextNode(candidate.fields.last_name));
        nameCell.style.fontWeight = 'bold';

        const voteShareRanges = [
            { min: 0.90, max: 1.00, label: "90-100%", midpoint: 0.95 },
            { min: 0.80, max: 0.90, label: "80-90%", midpoint: 0.85 },
            { min: 0.70, max: 0.80, label: "70-80%", midpoint: 0.75 },
            { min: 0.60, max: 0.70, label: "60-70%", midpoint: 0.65 },
            { min: 0.50, max: 0.60, label: "50-60%", midpoint: 0.55 },
            { min: 0.40, max: 0.50, label: "40-50%", midpoint: 0.45 },
            { min: 0.30, max: 0.40, label: "30-40%", midpoint: 0.35 },
            { min: 0.20, max: 0.30, label: "20-30%", midpoint: 0.25 },
            { min: 0.10, max: 0.20, label: "10-20%", midpoint: 0.15 },
            { min: 0.00, max: 0.10, label: "0-10%", midpoint: 0.05 }
        ];

        const voteShares = candidateVoteShares[pk];
        const minVoteShare = Math.min(...voteShares);
        const maxVoteShare = Math.max(...voteShares);

        const relevantRanges = voteShareRanges.filter(range => {
            return voteShares.some(share => {
                if (range.max === 1.00) {
                    return share >= range.min;
                } else {
                    return share >= range.min && share < range.max;
                }
            });
        });

        relevantRanges.forEach(({min, max, label, midpoint}) => {
            const row = table.insertRow();

            const colorCell = row.insertCell();
            colorCell.style.width = '16px';
            colorCell.style.height = '11px';

            colorCell.style.backgroundColor = blendVoteShareColor(candidate.fields.color_hex, midpoint);
            colorCell.style.border = '1px solid #ddd';

            const labelCell = row.insertCell();
            labelCell.textContent = label;
            labelCell.style.paddingLeft = '6px';
            labelCell.style.fontSize = '10px';
        });

        if (pk !== topCandidates[topCandidates.length - 1].pk) {
            const spacerRow = table.insertRow();
            const spacerCell = spacerRow.insertCell();
            spacerCell.colSpan = 2;
            spacerCell.style.height = '5px';
        }
    });

    container.appendChild(table);
    return container;
}

    function darkenColor(color, amount = 30) {
        const cacheKey = `dark_${color}_${amount}`;
        if (colorCache[cacheKey]) return colorCache[cacheKey];

        const rgb = hexToRgb(color);
        const darkerRgb = rgb.map(v => Math.max(0, v - amount));
        const result = rgbToHex(...darkerRgb);

        colorCache[cacheKey] = result;

        return result;
    }

    function calculatePercentile(values, percentile) {
        if (!values || values.length === 0) return 0;
        const sortedValues = [...values].sort((a, b) => a - b);
        const index = Math.floor(sortedValues.length * (percentile / 100));
        return sortedValues[index];
    }

    function getTurnoutChangeData() {
        const turnoutChangeData = {};

        campaignTrail_temp.states_json.forEach(state => {
            const stateId = state.pk;

            let actualVotes = 0;
            const stateResults = campaignTrail_temp.final_state_results.find(r => r.state === stateId);

            if (stateResults && stateResults.result) {
                stateResults.result.forEach(candidateResult => {
                    actualVotes += candidateResult.votes || 0;
                });
            } else {

                actualVotes = state.fields.popular_votes;
            }

            const originalTurnout = campaignTrail_temp.TurnoutSystem?.originalTurnouts?.[stateId] || state.fields.popular_votes;
            const changePercent = ((actualVotes - originalTurnout) / originalTurnout) * 100;
            turnoutChangeData[stateId] = changePercent;
        });

        return turnoutChangeData;
    }

function analyzePerformanceData() {
   candidates = [];
   campaignTrail_temp.final_state_results[0].result.forEach(result => {
       const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
       if (candidate) candidates.push(candidate);
   });

   candidateMaxPercentages = {};
   candidates.forEach(candidate => {
       candidateMaxPercentages[candidate.pk] = {
           max: 0,
           min: 1,
           avg: 0,
           median: 0,
           counts: 0,
           percentiles: []
       };
   });

   campaignTrail_temp.final_state_results.forEach(stateResult => {
       stateResult.result.forEach(candidateResult => {
        if (stateResult.abbr === "DC") return;
           const candidateData = candidateMaxPercentages[candidateResult.candidate];
           if (candidateData) {
               candidateData.max = Math.max(candidateData.max, candidateResult.percent);
               candidateData.min = Math.min(candidateData.min, candidateResult.percent);
               candidateData.avg += candidateResult.percent;
               candidateData.counts++;
               candidateData.percentiles.push(candidateResult.percent);
           }
       });
   });

   Object.values(candidateMaxPercentages).forEach(data => {
       if (data.counts > 0) {
           data.avg /= data.counts;
           data.percentiles.sort((a, b) => a - b);

           const midIndex = Math.floor(data.percentiles.length / 2);
           data.median = data.percentiles.length % 2 === 0
               ? (data.percentiles[midIndex - 1] + data.percentiles[midIndex]) / 2
               : data.percentiles[midIndex];

           data.p10 = calculatePercentile(data.percentiles, 10);
           data.p90 = calculatePercentile(data.percentiles, 90);
           data.p95 = calculatePercentile(data.percentiles, 95); 
       }
   });
}

function getPerformanceThresholds(candidatePk) {
    const data = candidateMaxPercentages[candidatePk];
    if (!data || data.counts === 0) return [0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05];

    let maxPct = data.max;
    const p90 = data.p90;
    const avgPct = data.avg;
    const p10 = data.p10;
    const minPct = data.min;

    const hasElectoralVotes = campaignTrail_temp.final_overall_results
        .find(r => r.candidate == candidatePk)?.electoral_votes > 0;

    const dcResult = campaignTrail_temp.final_state_results.find(r => r.abbr === "DC");
    if (dcResult) {
        const dcCandidate = dcResult.result.find(c => c.candidate === candidatePk);
        if (dcCandidate && dcCandidate.percent === maxPct) {
            if (dcCandidate.percent > p90 * 1.3 && p90 > 0.10) {
                maxPct = p90 * 1.1;
            }
        }
    }

    let thresholds;

    if (!hasElectoralVotes || maxPct <= 0.15) {

        if (maxPct > 0.08) {

            thresholds = [
                maxPct,                    
                maxPct * 0.85,            
                maxPct * 0.70,            
                maxPct * 0.55,            
                maxPct * 0.40,            
                maxPct * 0.25,            
                maxPct * 0.12             
            ];
        } else if (maxPct > 0.03) {

            thresholds = [
                maxPct,                   
                maxPct * 0.80,           
                maxPct * 0.60,           
                maxPct * 0.40,           
                maxPct * 0.25,           
                maxPct * 0.10            
            ];
        } else {

            const increment = maxPct / 5;
            thresholds = [
                maxPct,
                maxPct - increment * 0.8,
                maxPct - increment * 1.8,
                maxPct - increment * 2.9,
                maxPct - increment * 4.1
            ].filter(v => v > 0);
        }
    } else if (maxPct > 0.50) {

        if (maxPct - p90 > 0.20) {
            thresholds = [
                maxPct,
                Math.max(p90, maxPct * 0.88),
                Math.max(avgPct + (p90 - avgPct) * 0.6, maxPct * 0.75),
                Math.max(avgPct, maxPct * 0.62),
                Math.max(avgPct * 0.7, maxPct * 0.45),
                Math.max(p10, maxPct * 0.28),
                Math.max(minPct, maxPct * 0.15)
            ];
        } else {
            thresholds = [
                maxPct,
                maxPct * 0.85,
                maxPct * 0.70,
                maxPct * 0.55,
                maxPct * 0.40,
                maxPct * 0.25,
                maxPct * 0.12
            ];
        }
    } else if (maxPct > 0.25) {

        thresholds = [
            maxPct,
            maxPct * 0.82,
            maxPct * 0.65,
            maxPct * 0.48,
            maxPct * 0.32,
            maxPct * 0.18,
            maxPct * 0.08
        ];
    } else {

        const base = Math.pow(maxPct, 1/6);
        thresholds = [
            maxPct,
            Math.pow(base, 5),
            Math.pow(base, 4.2),
            Math.pow(base, 3.5),
            Math.pow(base, 2.8),
            Math.pow(base, 2.0),
            Math.pow(base, 1.2)
        ];
    }

    thresholds = thresholds
        .filter(v => v > 0)
        .filter((v, i, arr) => i === 0 || v < arr[i-1] * 0.90); 

    if (thresholds.length < 4) {
        const step = maxPct / 4;
        thresholds = [maxPct, maxPct - step, maxPct - step*2, maxPct - step*3].filter(v => v > 0);
    }

    return thresholds;
}
    function getCoalitionPerformanceThresholds(coalitionData) {
    if (!coalitionData || coalitionData.max === coalitionData.min) {
        return [0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05];
    }

    const maxPct = Math.max(coalitionData.max, 0.01);
    const p90 = coalitionData.p90;
    const avgPct = coalitionData.avg;
    const p10 = coalitionData.p10;

    let thresholds;

    if (maxPct > 0.75 && maxPct - p90 > 0.15) {

        if (maxPct > p90) {
            thresholds = [
                maxPct, 
                p90 + ((maxPct - p90) * 0.5), 
                p90,
                avgPct + ((p90 - avgPct) * 0.5),
                avgPct,
                p10,
                coalitionData.min
            ].filter((v, i, a) => i === 0 || v < a[i-1] * 0.95);
        } else {
            thresholds = [maxPct, p90, avgPct, p10, coalitionData.min];
        }
    } else if (maxPct > 0.40) {

        const normalizedSteps = [1.0, 0.95, 0.90, 0.80, 0.65, 0.50, 0.30];
        thresholds = normalizedSteps.map(step => 
            Math.max(maxPct * step, maxPct - (0.04 * (1 - step) * 10))
        );
    } else if (maxPct > 0.10) {

        thresholds = [
            maxPct,
            maxPct * 0.8,
            maxPct * 0.6,
            maxPct * 0.4,
            maxPct * 0.25,
            maxPct * 0.15
        ];
    } else if (maxPct > 0.03) {

        thresholds = [
            maxPct,
            maxPct * 0.75,
            maxPct * 0.5, 
            maxPct * 0.25,
            maxPct * 0.1
        ];
    } else {

        const step = maxPct / 4;
        thresholds = [
            maxPct,
            maxPct - step,
            maxPct - (step * 2),
            maxPct - (step * 3),
            0
        ].filter(v => v > 0);
    }

    return thresholds;
}

    function formatThreshold(value) {
        if (value >= 0.01) {
            return Math.round(value * 100) + '%';
        } else {
            return (value * 100).toFixed(1) + '%';
        }
    }

    function applyColorVariations() {
        if (!window._colorVariationsApplied) {
            campaignTrail_temp.candidate_json.forEach(candidate => {
                const fields = candidate.fields;

                if (!fields._original_color_hex) {
                    fields._original_color_hex = fields.color_hex;
                    fields._original_secondary_color_hex = fields.secondary_color_hex || fields.color_hex;
                }

                fields.color_hex = varyHexColor(fields._original_color_hex, 0.05);

                if (fields.secondary_color_hex) {
                    fields.secondary_color_hex = varyHexColor(fields._original_secondary_color_hex, 0.05);
                } else {

                    const primaryRGB = hexToRgb(fields.color_hex);
                    const whiteRGB = [255, 255, 255];
                    const secondaryRGB = interpolateColor(primaryRGB, whiteRGB, 0.7);
                    fields.secondary_color_hex = rgbToHex(...secondaryRGB);
                }
            });

            if (window.HistHexcolour && Array.isArray(window.HistHexcolour)) {
                window.HistHexcolour = window.HistHexcolour.map(hex => 
                    varyHexColor(hex, 0.05)
                );
            }

            window._colorVariationsApplied = true;
        }
    }

function getTopCandidates(limit = 5) {
    candidates = [];
    let totalPopularVotes = 0;

    campaignTrail_temp.final_overall_results.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) {
            candidates.push({
                pk: result.candidate,
                candidate: candidate,
                electoral_votes: result.electoral_votes,
                popular_votes: result.popular_votes
            });
            totalPopularVotes += result.popular_votes;
        }
    });

    const stateWinners = candidates.filter(c => c.electoral_votes > 0);

    if (stateWinners.length > 0) {

        stateWinners.sort((a, b) => {
            if (b.electoral_votes !== a.electoral_votes) {
                return b.electoral_votes - a.electoral_votes;
            }
            return b.popular_votes - a.popular_votes;
        });
        return stateWinners.slice(0, limit);
    } else {

        const significantCandidates = candidates.filter(c => 
            c.popular_votes / totalPopularVotes > 0.05
        );

        significantCandidates.sort((a, b) => b.popular_votes - a.popular_votes);

        return significantCandidates.slice(0, limit);
    }
}

function prepareStyles() {
    if (Object.keys(styleCache).length > 0) return;

    applyColorVariations();

    analyzePerformanceData();

    const turnoutChangeData = getTurnoutChangeData();

styleCache = {
    solid: {},
    margins: {},
    candidate_strength: {},
    competitiveness: {},
    turnout_change: {},
    vote_share: {},
    issue_stance: {},
    issue_weight: {},
    candidate_issue_alignment: {},
    tipping_point: {},
    coalition_builder: {},
    candidate_combiner: {}
};

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (candidates.length === 0) return;

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const stateAbbr = stateResult.abbr;
        const stateId = stateResult.state;

        stateDataCache[stateAbbr] = {
            id: stateId,
            results: stateResult.result,
            turnoutChange: turnoutChangeData[stateId] || 0
        };

        if (stateResult.result_time <= 500) {
            const winnerId = stateResult.result[0].candidate;
            const winner = campaignTrail_temp.candidate_json.find(c => c.pk === winnerId);

            if (winner) {

                styleCache.solid[stateAbbr] = { 
                    fill: winner.fields.color_hex,
                    hoverFill: darkenColor(winner.fields.color_hex)
                };

                if (stateResult.result.length >= 2) {
                    const margin = stateResult.result[0].percent - stateResult.result[1].percent;
                    const runnerId = stateResult.result[1].candidate;
                    const marginColor = blendMarginColor(winner.fields.color_hex, margin);

                    styleCache.margins[stateAbbr] = { 
                        fill: marginColor,
                        hoverFill: darkenColor(marginColor),
                        originalMargin: margin,
                        primaryColor: winner.fields.color_hex,
                        winner: winnerId,
                        runner: runnerId,
                        winnerPct: stateResult.result[0].percent,
                        runnerPct: stateResult.result[1].percent
                    };

                    const competitivenessColor = getCompetitivenessColor(margin);
                    styleCache.competitiveness[stateAbbr] = {
                        fill: competitivenessColor,
                        hoverFill: darkenColor(competitivenessColor),
                        margin: margin
                    };
                } else {
                    styleCache.margins[stateAbbr] = { 
                        fill: winner.fields.color_hex,
                        hoverFill: darkenColor(winner.fields.color_hex),
                        originalMargin: 1,
                        primaryColor: winner.fields.color_hex,
                        winner: winnerId,
                        runner: null,
                        winnerPct: stateResult.result[0].percent,
                        runnerPct: 0
                    };

                    styleCache.competitiveness[stateAbbr] = {
                        fill: "#0000FF",
                        hoverFill: "#0000DD",
                        margin: 1
                    };
                }

                const turnoutChangeColor = getTurnoutChangeColor(turnoutChangeData[stateId] || 0);
                styleCache.turnout_change[stateAbbr] = {
                    fill: turnoutChangeColor,
                    hoverFill: darkenColor(turnoutChangeColor),
                    turnoutChange: turnoutChangeData[stateId] || 0
                };

                const winnerVoteShare = stateResult.result[0].percent;
                const voteShareColor = blendVoteShareColor(winner.fields.color_hex, winnerVoteShare);
                styleCache.vote_share[stateAbbr] = {
                    fill: voteShareColor,
                    hoverFill: darkenColor(voteShareColor),
                    voteShare: winnerVoteShare,
                    primaryColor: winner.fields.color_hex,
                    winner: winnerId
                };

                if (campaignTrail_temp.issues_json && campaignTrail_temp.state_issue_score_json) {
                    styleCache.issue_stance[stateAbbr] = {};
                    styleCache.issue_weight[stateAbbr] = {};
                    styleCache.candidate_issue_alignment[stateAbbr] = {};

                    campaignTrail_temp.issues_json.forEach((issue, issueIdx) => {
                        const stateIssueData = campaignTrail_temp.state_issue_score_json.find(
                            sis => sis.fields.state === stateId && sis.fields.issue === issue.pk
                        );

                        if (stateIssueData) {
                            const stateScore = stateIssueData.fields.state_issue_score;
                            const weight = stateIssueData.fields.weight;

                            const stanceColor = getIssueStanceColor(stateScore);
                            const stanceNumber = getStanceNumber(stateScore);

                            styleCache.issue_stance[stateAbbr][issueIdx] = {
                                fill: stanceColor,
                                hoverFill: darkenColor(stanceColor),
                                stanceValue: stateScore,
                                stanceNumber: stanceNumber
                            };

                            if (!styleCache.issue_stance[stateAbbr].stanceValues) {
                                styleCache.issue_stance[stateAbbr].stanceValues = [];
                            }
                            styleCache.issue_stance[stateAbbr].stanceValues.push(stateScore);

                            const weightColor = getIssueWeightColor(weight, issueIdx);
                            styleCache.issue_weight[stateAbbr][issueIdx] = {
                                fill: weightColor,
                                hoverFill: darkenColor(weightColor),
                                weight: weight
                            };

                            styleCache.candidate_issue_alignment[stateAbbr][issueIdx] = {};

                            candidates.forEach((candidate, candIdx) => {
                                const candidateIssueData = campaignTrail_temp.candidate_issue_score_json?.find(
                                    cis => cis.fields.candidate === candidate.pk && cis.fields.issue === issue.pk
                                );

                                if (candidateIssueData) {
                                    const candidateScore = candidateIssueData.fields.issue_score;
                                    const alignment = Math.abs(stateScore - candidateScore);
                                    const alignmentColor = getCandidateIssueAlignment(stateScore, candidateScore);

                                    styleCache.candidate_issue_alignment[stateAbbr][issueIdx][candIdx] = {
                                        fill: alignmentColor,
                                        hoverFill: darkenColor(alignmentColor),
                                        stateScore: stateScore,
                                        candidateScore: candidateScore,
                                        alignment: alignment
                                    };
                                } else {

                                    styleCache.candidate_issue_alignment[stateAbbr][issueIdx][candIdx] = {
                                        fill: "#C9C9C9",
                                        hoverFill: "#AAAAAA",
                                        stateScore: stateScore,
                                        candidateScore: null, 
                                        alignment: 999 
                                    };
                                }
                            });
                        } else {

                            styleCache.issue_stance[stateAbbr][issueIdx] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                            styleCache.issue_weight[stateAbbr][issueIdx] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                            styleCache.candidate_issue_alignment[stateAbbr][issueIdx] = {};
                            candidates.forEach((_, candIdx) => {
                                styleCache.candidate_issue_alignment[stateAbbr][issueIdx][candIdx] = { 
                                    fill: "#C9C9C9", 
                                    hoverFill: "#AAAAAA",
                                    stateScore: null,
                                    candidateScore: null,
                                    alignment: 999
                                };
                            });
                        }
                    });

                    if (styleCache.issue_stance[stateAbbr].stanceValues && styleCache.issue_stance[stateAbbr].stanceValues.length > 0) {
                        const averageStance = styleCache.issue_stance[stateAbbr].stanceValues.reduce((sum, val) => sum + val, 0) / styleCache.issue_stance[stateAbbr].stanceValues.length;
                        const averageStanceColor = getAverageIssueStanceColor(averageStance);
                        const averageStanceNumber = getStanceNumber(averageStance);

                        styleCache.issue_stance[stateAbbr].average = {
                            fill: averageStanceColor,
                            hoverFill: darkenColor(averageStanceColor),
                            stanceValue: averageStance,
                            stanceNumber: averageStanceNumber
                        };

                        const averageStateStance = averageStance;
                        styleCache.candidate_issue_alignment[stateAbbr].average = {};

                        candidates.forEach((candidate, candIdx) => {
                            let candidateTotalScore = 0;
                            let candidateIssueCount = 0;
                            let hasValidStances = false;

                            campaignTrail_temp.issues_json.forEach(issue => {
                                const candidateIssueData = campaignTrail_temp.candidate_issue_score_json?.find(
                                    cis => cis.fields.candidate === candidate.pk && cis.fields.issue === issue.pk
                                );
                                if (candidateIssueData) {
                                    candidateTotalScore += candidateIssueData.fields.issue_score;
                                    candidateIssueCount++;
                                    hasValidStances = true;
                                }
                            });

                            if (hasValidStances && candidateIssueCount > 0) {
                                const candidateAverageScore = candidateTotalScore / candidateIssueCount;
                                const alignment = Math.abs(averageStateStance - candidateAverageScore);
                                const alignmentColor = getAverageCandidateIssueAlignment(averageStateStance, candidateAverageScore);

                                styleCache.candidate_issue_alignment[stateAbbr].average[candIdx] = {
                                    fill: alignmentColor,
                                    hoverFill: darkenColor(alignmentColor),
                                    stateScore: averageStateStance,
                                    candidateScore: candidateAverageScore,
                                    alignment: alignment
                                };
                            } else {

                                styleCache.candidate_issue_alignment[stateAbbr].average[candIdx] = {
                                    fill: "#C9C9C9",
                                    hoverFill: "#AAAAAA",
                                    stateScore: averageStateStance,
                                    candidateScore: null,
                                    alignment: 999
                                };
                            }
                        });
                    }
                } else {

                    styleCache.issue_stance[stateAbbr] = {};
                    styleCache.issue_weight[stateAbbr] = {};
                    styleCache.candidate_issue_alignment[stateAbbr] = {};
                }

                styleCache.tipping_point[stateAbbr] = {
                fill: "#C9C9C9", 
                  hoverFill: "#AAAAAA"
                };

                styleCache.coalition_builder[stateAbbr] = {
                    fill: "#C9C9C9",
                    hoverFill: "#AAAAAA"
                };

                styleCache.candidate_strength[stateAbbr] = {};
                candidates.forEach((candidate, idx) => {
                    const candidateResult = stateResult.result.find(r => r.candidate === candidate.pk);
                    const candidateData = candidateMaxPercentages[candidate.pk];

                    const nationalResult = campaignTrail_temp.final_overall_results.find(r => r.candidate === candidate.pk);
                    const totalNationalVotes = campaignTrail_temp.final_overall_results.reduce((sum, r) => sum + r.popular_votes, 0);
                    const nationalAverage = nationalResult && totalNationalVotes > 0 ? 
                        nationalResult.popular_votes / totalNationalVotes : 0;

                    if (candidateResult) {
                        const perfColor = blendPerformanceColor(
                            candidate.fields.color_hex, 
                            candidateResult.percent,
                            candidateData
                        );

                        const relativePerformance = candidateResult.percent - nationalAverage;
                        const relPerfColor = blendRelativePerformanceColor(
                            candidate.fields.color_hex,
                            relativePerformance,
                            nationalAverage
                        );

                        styleCache.candidate_strength[stateAbbr][idx] = {
                            fill: perfColor,
                            hoverFill: darkenColor(perfColor),
                            relativeFill: relPerfColor,
                            relativeHoverFill: darkenColor(relPerfColor),
                            percent: candidateResult.percent,
                            relativePercent: relativePerformance,
                            nationalAverage: nationalAverage,
                            primaryColor: candidate.fields.color_hex,
                            thresholds: getPerformanceThresholds(candidate.pk),
                            maxPercent: candidateData.max
                        };
                    } else {
                        styleCache.candidate_strength[stateAbbr][idx] = {
                            fill: "#EEEEEE",
                            hoverFill: "#DDDDDD",
                            relativeFill: "#EEEEEE",
                            relativeHoverFill: "#DDDDDD",
                            percent: 0,
                            relativePercent: -nationalAverage,
                            nationalAverage: nationalAverage,
                            primaryColor: candidate.fields.color_hex,
                            thresholds: getPerformanceThresholds(candidate.pk),
                            maxPercent: candidateData.max
                        };
                    }
                });
            } else {

                styleCache.solid[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                styleCache.margins[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                styleCache.competitiveness[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                styleCache.turnout_change[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                styleCache.vote_share[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                styleCache.coalition_builder[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                styleCache.candidate_strength[stateAbbr] = {};
                candidates.forEach((_, idx) => {
                    styleCache.candidate_strength[stateAbbr][idx] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
                });
            }
        } else {

            styleCache.solid[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
            styleCache.margins[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
            styleCache.competitiveness[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
            styleCache.turnout_change[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
            styleCache.vote_share[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
            styleCache.coalition_builder[stateAbbr] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
            styleCache.candidate_strength[stateAbbr] = {};
            candidates.forEach((_, idx) => {
                styleCache.candidate_strength[stateAbbr][idx] = { fill: "#C9C9C9", hoverFill: "#AAAAAA" };
            });
        }
        styleCache.candidate_combiner[stateAbbr] = {
            fill: "#C9C9C9",
            hoverFill: "#AAAAAA"
        };
    });
}

function processStateUpdateQueue() {
    if (!stateUpdateQueue.length || animationFrameRequested) return;

    animationFrameRequested = true;

    requestAnimationFrame(() => {
        stateUpdateQueue.forEach(update => {
            update.shape.attr('fill', update.fill);
        });

        stateUpdateQueue.length = 0;
        animationFrameRequested = false;

        replaceMapHoverBehavior();
    });
}

function replaceMapHoverBehavior() {
    const map = $('#map_container').data('plugin-usmap');
    if (!map || !map.stateShapes) return;

    map._hoverReplacementDone = false;

    if (map._hoverReplacementDone) return;
    map._hoverReplacementDone = true;

    if (!document.getElementById('map-cursor-style')) {
        const style = document.createElement('style');
        style.id = 'map-cursor-style';
        style.textContent = '#map_container svg path { cursor: pointer !important; }';
        document.head.appendChild(style);
    }

    for (const stateAbbr in map.stateShapes) {
        const stateShape = map.stateShapes[stateAbbr];
        if (!stateShape || typeof stateShape.hover !== 'function') continue;

        stateShape.unhover();
        stateShape.unhover(); 

        if (stateShape.node) {
            stateShape.node.onmouseover = null;
            stateShape.node.onmouseout = null;
        }

        stateShape.hover(
            function() {

                if (map.options.mouseover && typeof map.options.mouseover === 'function') {
                    map.options.mouseover(null, { name: stateAbbr });
                }
            },
            function() {

                if (map.options.mouseout && typeof map.options.mouseout === 'function') {
                    map.options.mouseout(null, { name: stateAbbr });
                }
            }
        );

        stateShape.click(function() {
            if (map.options.click && typeof map.options.click === 'function') {
                map.options.click(null, { name: stateAbbr });
            }
        });
    }
}
function calculateTippingPointPath() {
    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;

    let targetCandidate = null;
    let maxEVs = 0;

    campaignTrail_temp.final_overall_results.forEach(result => {
        if (result.electoral_votes < winningThreshold && result.electoral_votes > maxEVs) {
            maxEVs = result.electoral_votes;
            targetCandidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        }
    });

    if (!targetCandidate) return null;

    const currentEVs = maxEVs;
    const neededEVs = winningThreshold - currentEVs;

    const availableStates = [];
    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length >= 2) {
            const winnerId = stateResult.result[0].candidate;
            if (winnerId !== targetCandidate.pk) {
                const state = campaignTrail_temp.states_json.find(s => s.pk === stateResult.state);
                if (!state) return;

                const targetResult = stateResult.result.find(r => r.candidate === targetCandidate.pk);
                const targetPercent = targetResult ? targetResult.percent : 0;
                const winnerPercent = stateResult.result[0].percent;
                const deficit = winnerPercent - targetPercent;

                availableStates.push({
                    abbr: stateResult.abbr,
                    stateId: stateResult.state,
                    electoralVotes: state.fields.electoral_votes,
                    deficit,
                    pathPosition: null,
                    isRequired: false
                });
            }
        }
    });

    availableStates.sort((a, b) => a.deficit - b.deficit);

    let runningEVs = 0;
    const path = [];
    let tippingPointState = null;

    for (const state of availableStates) {
        if (runningEVs >= neededEVs) {

            state.pathPosition = path.length + 1;
            state.isRequired = false;
            path.push(state);
            if (path.length >= 15) break; 
        } else {

            state.pathPosition = path.length + 1;
            state.isRequired = true;
            path.push(state);
            runningEVs += state.electoralVotes;

            if (runningEVs >= neededEVs && !tippingPointState) {
                tippingPointState = state.abbr;
            }
        }
    }

    const totalPathEVs = path.reduce((sum, state) => sum + state.electoralVotes, 0);

    return {
        candidate: targetCandidate,
        path: path,
        pathLength: path.length,
        currentEVs: currentEVs,
        neededEVs: neededEVs,
        totalPathEVs: totalPathEVs,
        tippingPointState: tippingPointState
    };
}
function calculateTippingPointPathFromCandidate(candidateId) {
    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;
    const candidateEV = campaignTrail_temp.final_overall_results.find(r => r.candidate === candidateId)?.electoral_votes || 0;

    if (candidateEV >= winningThreshold) return null;

    const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === candidateId);
    if (!candidate) return null;

    const availableStates = [];
    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length >= 2) {
            const winnerId = stateResult.result[0].candidate;
            if (winnerId !== candidateId) {
                const state = campaignTrail_temp.states_json.find(s => s.pk === stateResult.state);
                if (!state) return;
                const targetResult = stateResult.result.find(r => r.candidate === candidateId);
                const targetPercent = targetResult ? targetResult.percent : 0;
                const winnerPercent = stateResult.result[0].percent;
                const deficit = winnerPercent - targetPercent;
                availableStates.push({
                    abbr: stateResult.abbr,
                    stateId: stateResult.state,
                    electoralVotes: state.fields.electoral_votes,
                    deficit,
                    pathPosition: null,
                    isRequired: false 
                });
            }
        }
    });

    availableStates.sort((a, b) => a.deficit - b.deficit);
    const neededEVs = winningThreshold - candidateEV;
    let runningEVs = 0;
    const path = [];
    let tippingPointState = null;

    for (const state of availableStates) {
        const wasUnderThreshold = runningEVs < neededEVs;
        state.pathPosition = path.length + 1;
        state.isRequired = wasUnderThreshold; 
        path.push(state);
        runningEVs += state.electoralVotes;

        if (wasUnderThreshold && runningEVs >= neededEVs && !tippingPointState) {
            tippingPointState = state.abbr;
        }

        if (runningEVs >= neededEVs && path.filter(s => !s.isRequired).length >= 3) {
            break;
        }
    }

    const totalPathEVs = path.reduce((sum, state) => sum + state.electoralVotes, 0);

    return { 
        candidate, 
        path, 
        currentEVs: candidateEV,
        neededEVs: neededEVs,
        totalPathEVs: totalPathEVs,
        tippingPointState: tippingPointState
    };
}
function createTippingPointCandidateSelector() {
    const container = document.createElement('div');
    container.style.marginBottom = '10px';

    const label = document.createElement('label');
    label.textContent = 'Perspective: ';
    label.style.marginRight = '5px';
    container.appendChild(label);

    const select = document.createElement('select');
    campaignTrail_temp.candidate_json.forEach((candidate, idx) => {
        const option = document.createElement('option');
        option.value = candidate.pk;
        option.textContent = candidate.fields.last_name;
        if (candidate.pk === selectedCandidateIndex) option.selected = true;
        select.appendChild(option);
    });

    select.addEventListener('change', (e) => {
        selectedCandidateIndex = parseInt(e.target.value);
        updateMapStyles();
        updateLegend();
    });

    container.appendChild(select);
    return container;
}
function getTippingPointColor(pathPosition, isRequired, deficit, pathLength, candidateColor) {
    if (!isRequired) return null;

    const baseRGB = hexToRgb(candidateColor);

    const totalSteps = Math.min(pathLength, 7);

    const colors = [];

    for (let i = 0; i < totalSteps; i++) {
        const intensity = 1 - (i / (totalSteps - 1)) * 0.7; 
        const blendedRGB = baseRGB.map(channel => Math.round(channel * intensity));
        colors.push(rgbToHex(...blendedRGB));
    }

    if (totalSteps <= 7) {
        const predefinedColors = ["#8b0000", "#ff0000", "#ff4500", "#ffa500", "#ffcc80", "#ffff00", "#ffffcc"];
        return predefinedColors[Math.min(pathPosition - 1, predefinedColors.length - 1)];
    }

    const colorIndex = Math.min(pathPosition - 1, colors.length - 1);
    return colors[colorIndex];
}

function updateMapStyles() {
    const map = $('#map_container').data('plugin-usmap');
    if (!map || !map.stateShapes) return;

    let styles;
    switch(currentMode) {
        case VISUALIZATION_MODES.MARGINS:
            styles = styleCache.margins;
            break;
        case VISUALIZATION_MODES.CANDIDATE_STRENGTH:
            styles = {};
            for (const stateAbbr in styleCache.candidate_strength) {
                const stateData = styleCache.candidate_strength[stateAbbr][selectedCandidateIndex];
                if (stateData) {
                    if (candidatePerformanceMode === 'relative') {
                        styles[stateAbbr] = {
                            fill: stateData.relativeFill,
                            hoverFill: stateData.relativeHoverFill
                        };
                    } else {
                        styles[stateAbbr] = {
                            fill: stateData.fill,
                            hoverFill: stateData.hoverFill
                        };
                    }
                } else {
                    styles[stateAbbr] = { fill: "#EEEEEE", hoverFill: "#DDDDDD" };
                }
            }
            break;
        case VISUALIZATION_MODES.COMPETITIVENESS:
            styles = styleCache.competitiveness;
            break;
        case VISUALIZATION_MODES.TURNOUT_CHANGE:
            styles = styleCache.turnout_change;
            break;
        case VISUALIZATION_MODES.VOTE_SHARE:
            styles = styleCache.vote_share;
            break;
        case VISUALIZATION_MODES.ISSUE_STANCE:
            styles = {};
            if (showAverageIssueStance) {

                for (const stateAbbr in styleCache.issue_stance) {
                    if (styleCache.issue_stance[stateAbbr].average) {
                        styles[stateAbbr] = styleCache.issue_stance[stateAbbr].average;
                    } else {
                        styles[stateAbbr] = { fill: "#EEEEEE", hoverFill: "#DDDDDD" };
                    }
                }
            } else {

                for (const stateAbbr in styleCache.issue_stance) {
                    if (styleCache.issue_stance[stateAbbr][selectedIssueIndex]) {
                        styles[stateAbbr] = styleCache.issue_stance[stateAbbr][selectedIssueIndex];
                    } else {
                        styles[stateAbbr] = { fill: "#EEEEEE", hoverFill: "#DDDDDD" };
                    }
                }
            }
            break;
        case VISUALIZATION_MODES.ISSUE_WEIGHT:
            styles = {};
            for (const stateAbbr in styleCache.issue_weight) {
                if (styleCache.issue_weight[stateAbbr][selectedIssueIndex]) {
                    styles[stateAbbr] = styleCache.issue_weight[stateAbbr][selectedIssueIndex];
                } else {
                    styles[stateAbbr] = { fill: "#EEEEEE", hoverFill: "#DDDDDD" };
                }
            }
            break;
case VISUALIZATION_MODES.CANDIDATE_ISSUE_ALIGNMENT:
    styles = {};

    if (alignmentComparisonMode === 'comparison') {

        for (const stateAbbr in styleCache.candidate_issue_alignment) {
            let bestAlignment = 999;
            let bestCandidateIdx = -1;
            let bestCandidateColor = "#EEEEEE";
            let validCandidatesFound = false;

            selectedComparisonCandidates.forEach(candIdx => {
                if (candIdx >= candidates.length) return;

                let alignment;

                if (showAverageIssueStance) {
                    const alignmentData = styleCache.candidate_issue_alignment[stateAbbr]?.average?.[candIdx];
                    if (alignmentData && alignmentData.alignment !== undefined && alignmentData.alignment < 999 && alignmentData.candidateScore !== null) {
                        alignment = alignmentData.alignment;
                        validCandidatesFound = true;
                    }
                } else {
                    const alignmentData = styleCache.candidate_issue_alignment[stateAbbr]?.[selectedIssueIndex]?.[candIdx];
                    if (alignmentData && alignmentData.alignment !== undefined && alignmentData.alignment < 999 && alignmentData.candidateScore !== null) {
                        alignment = alignmentData.alignment;
                        validCandidatesFound = true;
                    }
                }

                if (alignment !== undefined && alignment < 999 && alignment < bestAlignment) {
                    bestAlignment = alignment;
                    bestCandidateIdx = candIdx;
                    bestCandidateColor = candidates[candIdx].fields.color_hex;
                }
            });

            if (validCandidatesFound && bestCandidateIdx !== -1) {

                const maxAlignment = 2.0; 
                const normalizedAlignment = Math.min(bestAlignment / maxAlignment, 1.0);

                const baseRGB = hexToRgb(bestCandidateColor);
                const whiteRGB = [255, 255, 255];

                const whiteBlendFactor = 0.1 + (normalizedAlignment * 0.8); 
                const colorIntensity = 1.0 - whiteBlendFactor;

                const blendedRGB = interpolateColor(baseRGB, whiteRGB, whiteBlendFactor);
                const resultColor = rgbToHex(...blendedRGB);

                styles[stateAbbr] = {
                    fill: resultColor,
                    hoverFill: darkenColor(resultColor),
                    bestCandidate: bestCandidateIdx,
                    bestAlignment: bestAlignment,
                    alignmentQuality: 1.0 - normalizedAlignment
                };
            } else {

                styles[stateAbbr] = { 
                    fill: "#DDDDDD", 
                    hoverFill: "#CCCCCC",
                    bestCandidate: -1,
                    bestAlignment: 999,
                    alignmentQuality: 0
                };
            }
        }
    } else {

        if (showAverageIssueStance) {
            for (const stateAbbr in styleCache.candidate_issue_alignment) {
                const alignmentData = styleCache.candidate_issue_alignment[stateAbbr]?.average?.[selectedAlignmentCandidateIndex];
                if (alignmentData && alignmentData.alignment < 999 && alignmentData.candidateScore !== null) {

                    styles[stateAbbr] = {
                        fill: alignmentData.fill,
                        hoverFill: alignmentData.hoverFill,
                        alignment: alignmentData.alignment,
                        stateScore: alignmentData.stateScore,
                        candidateScore: alignmentData.candidateScore
                    };
                } else {
                    styles[stateAbbr] = { fill: "#EEEEEE", hoverFill: "#DDDDDD" };
                }
            }
        } else {
            for (const stateAbbr in styleCache.candidate_issue_alignment) {
                const alignmentData = styleCache.candidate_issue_alignment[stateAbbr]?.[selectedIssueIndex]?.[selectedAlignmentCandidateIndex];
                if (alignmentData && alignmentData.alignment < 999 && alignmentData.candidateScore !== null) {

                    styles[stateAbbr] = {
                        fill: alignmentData.fill,
                        hoverFill: alignmentData.hoverFill,
                        alignment: alignmentData.alignment,
                        stateScore: alignmentData.stateScore,
                        candidateScore: alignmentData.candidateScore
                    };
                } else {
                    styles[stateAbbr] = { fill: "#EEEEEE", hoverFill: "#DDDDDD" };
                }
            }
        }
    }
    break;
            case VISUALIZATION_MODES.TIPPING_POINT:
    const tippingPointData = calculateTippingPointPath();
    styles = {};

    if (tippingPointData) {

        for (const stateAbbr in styleCache.tipping_point) {
            styles[stateAbbr] = { fill: "#E0E0E0", hoverFill: "#D0D0D0" };
        }

        campaignTrail_temp.final_state_results.forEach(stateResult => {
            if (stateResult.result_time <= 500 && stateResult.result.length > 0) {
                const winnerId = stateResult.result[0].candidate;
                if (winnerId === tippingPointData.candidate.pk) {
                    const color = tippingPointData.candidate.fields.color_hex;
                    styles[stateResult.abbr] = {
                        fill: color,
                        hoverFill: darkenColor(color)
                    };
                }
            }
        });

        tippingPointData.path.forEach(state => {
            const color = getTippingPointColor(
                state.pathPosition, 
                state.isRequired, 
                state.deficit, 
                tippingPointData.path.length,
                tippingPointData.candidate.fields.color_hex
            );
            if (color) {
                styles[state.abbr] = {
                    fill: color,
                    hoverFill: darkenColor(color)
                };
            }
        });
    } else {

        for (const stateAbbr in styleCache.solid) {
            styles[stateAbbr] = styleCache.solid[stateAbbr];
        }
    }
    break;
case VISUALIZATION_MODES.COALITION_BUILDER:
    coalitionResults = calculateCoalitionResults(coalitionCandidateIndex, coalitionVoteShare);
    styles = {};

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    for (const stateAbbr in coalitionResults.states) {
        const stateData = coalitionResults.states[stateAbbr];
        const newWinnerCandidate = candidates.find(c => c.pk === stateData.newWinner);

        if (newWinnerCandidate) {
            const newResults = stateData.newResults;
            const margin = newResults.length >= 2 ? newResults[0].percent - newResults[1].percent : newResults[0].percent;

            if (coalitionMode === 'solid') {
                styles[stateAbbr] = {
                    fill: newWinnerCandidate.fields.color_hex,
                    hoverFill: darkenColor(newWinnerCandidate.fields.color_hex)
                };
            } else if (coalitionMode === 'margins') {
                const marginColor = blendMarginColor(newWinnerCandidate.fields.color_hex, margin);
                styles[stateAbbr] = {
                    fill: marginColor,
                    hoverFill: darkenColor(marginColor)
                };
            } else if (coalitionMode === 'performance') {

                const targetCandidate = candidates[coalitionCandidateIndex];
                const targetResult = newResults.find(r => r.candidate === targetCandidate.pk);
                const targetPercent = targetResult ? targetResult.percent : 0;

                const candidateData = candidateMaxPercentages[targetCandidate.pk];
                const perfColor = blendPerformanceColor(
                    targetCandidate.fields.color_hex, 
                    targetPercent,
                    candidateData
                );

                styles[stateAbbr] = {
                    fill: perfColor,
                    hoverFill: darkenColor(perfColor)
                };
            }
        } else {
            styles[stateAbbr] = {
                fill: "#E0E0E0",
                hoverFill: "#D0D0D0"
            };
        }
    }
    break;
                    case VISUALIZATION_MODES.CANDIDATE_COMBINER:
    if (headToHeadMode) {

        headToHeadResults = calculateHeadToHeadResults(
            headToHeadTeam1Index1, headToHeadTeam1Index2, 
            headToHeadTeam2Index1, headToHeadTeam2Index2
        );

        styles = {};

        candidates = [];
        campaignTrail_temp.final_state_results[0].result.forEach(result => {
            const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
            if (candidate) candidates.push(candidate);
        });

        campaignTrail_temp.final_state_results.forEach(stateResult => {
            const stateAbbr = stateResult.abbr;
            const stateData = headToHeadResults.states[stateAbbr];

            if (stateData) {
                if (stateData.team1Wins) {
                    const team1Color = candidates[headToHeadTeam1Index1].fields.color_hex;
                    const marginColor = blendMarginColor(team1Color, stateData.margin);
                    styles[stateAbbr] = {
                        fill: marginColor,
                        hoverFill: darkenColor(marginColor)
                    };
                } else {
                    const team2Color = candidates[headToHeadTeam2Index1].fields.color_hex;
                    const marginColor = blendMarginColor(team2Color, stateData.margin);
                    styles[stateAbbr] = {
                        fill: marginColor,
                        hoverFill: darkenColor(marginColor)
                    };
                }
            } else {
                styles[stateAbbr] = {
                    fill: "#E0E0E0",
                    hoverFill: "#D0D0D0"
                };
            }
        });
    } else {

        combinerResults = calculateCombinerResults(combinedCandidateIndex1, combinedCandidateIndex2, combinedCandidateIndex3);
        styles = {};

        candidates = [];
        campaignTrail_temp.final_state_results[0].result.forEach(result => {
            const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
            if (candidate) candidates.push(candidate);
        });

        campaignTrail_temp.final_state_results.forEach(stateResult => {
            const stateAbbr = stateResult.abbr;
            const stateData = combinerResults.states[stateAbbr];

            if (stateData && stateData.newWinner) {
                const newWinnerCandidate = candidates.find(c => c.pk === stateData.newWinner);
                if (newWinnerCandidate) {
                    const marginColor = blendMarginColor(newWinnerCandidate.fields.color_hex, stateData.projectedMargin);
                    styles[stateAbbr] = {
                        fill: marginColor,
                        hoverFill: darkenColor(marginColor)
                    };
                }
            } else {

                const winnerId = stateResult.result[0].candidate;
                const winnerCandidate = candidates.find(c => c.pk === winnerId);
                if (winnerCandidate) {
                    styles[stateAbbr] = {
                        fill: winnerCandidate.fields.color_hex,
                        hoverFill: darkenColor(winnerCandidate.fields.color_hex)
                    };
                }
            }
        });
    }
    break;
        default:
            styles = styleCache.solid;
    }

    stateUpdateQueue.length = 0;

    for (const stateAbbr in styles) {
        if (map.stateShapes[stateAbbr]) {
            stateUpdateQueue.push({
                shape: map.stateShapes[stateAbbr],
                fill: styles[stateAbbr].fill
            });
        }
    }

    processStateUpdateQueue();
}

    function createMarginLegend() {
        const container = document.createElement('div');
        container.style.paddingRight = '5px';

        const topCandidates = getTopCandidates();

        const title = document.createElement('div');
        title.textContent = 'Margin of victory';
        title.style.fontWeight = 'bold';
        title.style.marginBottom = '5px';
        title.style.textAlign = 'center';
        container.appendChild(title);

        const table = document.createElement('table');
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';

        topCandidates.forEach(({candidate, pk}) => {
            const nameRow = table.insertRow();
            const nameCell = nameRow.insertCell();
            nameCell.colSpan = 2;
            nameCell.style.paddingTop = '4px';
            nameCell.style.paddingBottom = '2px';

            const colorSpan = document.createElement('span');
            colorSpan.style.display = 'inline-block';
            colorSpan.style.width = '12px';
            colorSpan.style.height = '12px';
            colorSpan.style.backgroundColor = candidate.fields.color_hex;
            colorSpan.style.marginRight = '4px';
            colorSpan.style.border = '1px solid #999';

            nameCell.appendChild(colorSpan);
            nameCell.appendChild(document.createTextNode(candidate.fields.last_name));
            nameCell.style.fontWeight = 'bold';

            const marginRanges = [
                { range: ">15% (Safe)", margin: 0.20 },
                { range: "10-15% (Solid)", margin: 0.12 },
                { range: "5-10% (Likely)", margin: 0.07 },
                { range: "1-5% (Lean)", margin: 0.03 },
                { range: "<1% (Tossup)", margin: 0.005 }
            ];

            marginRanges.forEach(({range, margin}) => {
                const row = table.insertRow();

                const colorCell = row.insertCell();
                colorCell.style.width = '16px';
                colorCell.style.height = '11px';
                colorCell.style.backgroundColor = blendMarginColor(candidate.fields.color_hex, margin);
                colorCell.style.border = '1px solid #ddd';

                const labelCell = row.insertCell();
                labelCell.textContent = range;
                labelCell.style.paddingLeft = '6px';
                labelCell.style.fontSize = '10px';
            });

            if (pk !== topCandidates[topCandidates.length - 1].pk) {
                const spacerRow = table.insertRow();
                const spacerCell = spacerRow.insertCell();
                spacerCell.colSpan = 2;
                spacerCell.style.height = '5px';
            }
        });

        container.appendChild(table);
        return container;
    }

function createPerformanceLegend(candidateIndex) {
    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (candidateIndex >= candidates.length) return null;
    const candidate = candidates[candidateIndex];

    const candidateData = candidateMaxPercentages[candidate.pk];
    if (!candidateData) return null;

    const thresholds = getPerformanceThresholds(candidate.pk);
    const maxPercent = candidateData.max;

    const hasElectoralVotes = campaignTrail_temp.final_overall_results
        .find(r => r.candidate == candidate.pk)?.electoral_votes > 0;

    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = candidate.fields.last_name + ' Performance';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';
    statsDiv.textContent = `Best: ${formatThreshold(maxPercent)} | Avg: ${formatThreshold(candidateData.avg)}`;
    container.appendChild(statsDiv);

    const tierDiv = document.createElement('div');
    tierDiv.style.fontSize = '8px';
    tierDiv.style.marginBottom = '5px';
    tierDiv.style.textAlign = 'center';
    tierDiv.style.color = '#777';
    tierDiv.style.fontStyle = 'italic';
    tierDiv.textContent = 'Darker = Higher Performance | Lighter = Lower Performance.';
    container.appendChild(tierDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const getPerformanceLabel = (threshold, index, maxThreshold) => {
        if (!hasElectoralVotes) {

            if (index === 0) {
                return `${formatThreshold(threshold)}+`;
            } else if (index === 1) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === 2) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === 3) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === 4) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === thresholds.length - 1) {
                return `Up to ${formatThreshold(threshold)}`;
            } else {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            }
        } else {

            if (index === 0) {
                return `${formatThreshold(threshold)}+`;
            } else if (index === 1) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === 2) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === 3) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === 4) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === 5) {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            } else if (index === thresholds.length - 1) {
                return `Up to ${formatThreshold(threshold)}`;
            } else {
                return `${formatThreshold(threshold)} - ${formatThreshold(thresholds[index-1])}`;
            }
        }
    };

    for (let i = 0; i < thresholds.length; i++) {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';

        let displayValue;
        if (i === 0) {
            displayValue = thresholds[i];
        } else if (i === thresholds.length - 1) {
            displayValue = thresholds[i] * 0.5;
        } else {
            displayValue = (thresholds[i] + thresholds[i-1]) / 2;
        }

        colorCell.style.backgroundColor = blendPerformanceColor(
            candidate.fields.color_hex, 
            displayValue,
            candidateData
        );
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();
        labelCell.textContent = getPerformanceLabel(thresholds[i], i, thresholds[0]);
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '10px';
    }

    container.appendChild(table);

    const dcResult = campaignTrail_temp.final_state_results.find(r => r.abbr === "DC");
    if (dcResult) {
        const dcCandidateResult = dcResult.result.find(c => c.candidate === candidate.pk);
        const dcPercent = dcCandidateResult?.percent ?? 0;
        const dcNote = document.createElement('div');
        dcNote.style.fontSize = '8px';
        dcNote.style.marginTop = '5px';
        dcNote.style.textAlign = 'center';
        dcNote.style.color = '#777';
        dcNote.style.fontStyle = 'italic';
        dcNote.textContent = `DC is ignored (${(dcPercent * 100).toFixed(1)}%)`;
        container.appendChild(dcNote);
    }

    return container;
}
function createRelativePerformanceLegend(candidateIndex) {
    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (candidateIndex >= candidates.length) return null;
    const candidate = candidates[candidateIndex];

    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = candidate.fields.last_name + ' vs National Average';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    const nationalResult = campaignTrail_temp.final_overall_results.find(r => r.candidate === candidate.pk);
    const totalNationalVotes = campaignTrail_temp.final_overall_results.reduce((sum, r) => sum + r.popular_votes, 0);
    const nationalAverage = nationalResult && totalNationalVotes > 0 ? 
        nationalResult.popular_votes / totalNationalVotes : 0;

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';
    statsDiv.textContent = `National Average: ${(nationalAverage * 100).toFixed(1)}%`;
    container.appendChild(statsDiv);

    let bestRelative = -1;
    let worstRelative = 1;
    let bestState = '';
    let worstState = '';

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const candidateResult = stateResult.result.find(r => r.candidate === candidate.pk);
        if (candidateResult) {
            const relative = candidateResult.percent - nationalAverage;
            if (relative > bestRelative) {
                bestRelative = relative;
                bestState = stateResult.abbr;
            }
            if (relative < worstRelative) {
                worstRelative = relative;
                worstState = stateResult.abbr;
            }
        }
    });

    const rangeDiv = document.createElement('div');
    rangeDiv.style.fontSize = '8px';
    rangeDiv.style.marginBottom = '5px';
    rangeDiv.style.textAlign = 'center';
    rangeDiv.style.color = '#666';
    rangeDiv.textContent = `Best: ${bestState} (+${(bestRelative * 100).toFixed(1)}%) | Worst: ${worstState} (${(worstRelative * 100).toFixed(1)}%)`;
    container.appendChild(rangeDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const isLowPerformer = nationalAverage < 0.10;

    const ranges = isLowPerformer ? [

        { label: "2x+ national avg", relativeExample: nationalAverage * 2.0 },
        { label: "1.5-2x national", relativeExample: nationalAverage * 0.75 },
        { label: "1.2-1.5x national", relativeExample: nationalAverage * 0.35 },
        { label: "0.8-1.2x nationalge", relativeExample: 0 },
        { label: "0.5-0.8x national", relativeExample: -nationalAverage * 0.4 },
        { label: "0.2-0.5x national", relativeExample: -nationalAverage * 0.7 },
        { label: "<0.2x national", relativeExample: -nationalAverage * 0.9 }
    ] : [

        { label: "+15%+", relativeExample: 0.18 },
        { label: "+10 to +15%", relativeExample: 0.125 },
        { label: "+5 to +10% ", relativeExample: 0.075 },
        { label: "+2 to +5%", relativeExample: 0.035 },
        { label: "-2 to +2%", relativeExample: 0 },
        { label: "-2 to -5%", relativeExample: -0.035 },
        { label: "-5 to -10%", relativeExample: -0.075 },
        { label: "-10 to -15%", relativeExample: -0.125 },
        { label: "-15%+", relativeExample: -0.18 }
    ];

    ranges.forEach(({label, relativeExample}) => {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';

        colorCell.style.backgroundColor = blendRelativePerformanceColor(
            candidate.fields.color_hex, 
            relativeExample,
            nationalAverage
        );
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();
        labelCell.textContent = label;
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '10px';
    });

    container.appendChild(table);

    return container;
}

function createCompetitivenessLegend() {
    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = 'Race competitiveness';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    let mostCompetitive = { state: '', margin: 1 };
    let leastCompetitive = { state: '', margin: 0 };

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length >= 2) {
            const margin = stateResult.result[0].percent - stateResult.result[1].percent;

            if (margin < mostCompetitive.margin) {
                mostCompetitive = { state: stateResult.abbr, margin: margin };
            }
            if (margin > leastCompetitive.margin) {
                leastCompetitive = { state: stateResult.abbr, margin: margin };
            }
        }
    });

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';
    statsDiv.textContent = `Most competitive: ${mostCompetitive.state} | Least: ${leastCompetitive.state}`;
    container.appendChild(statsDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const ranges = [
        { color: "#FF0000", label: "<1% (Tossup)" },
        { color: "#FF3300", label: "1-2.5% (Very Close)" },
        { color: "#FF6600", label: "2.5-5% (Close)" },
        { color: "#FF9900", label: "5-7.5% (Lean)" },
        { color: "#FFCC00", label: "7.5-10% (Likely)" },
        { color: "#FFFF00", label: "10-15% (Safe)" },
        { color: "#AADD00", label: "15-20% (Very Safe)" },
        { color: "#55BB00", label: "20-30% (Solid)" },
        { color: "#0000FF", label: ">30% (Landslide)" }
    ];

    ranges.forEach(({color, label}) => {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';
        colorCell.style.backgroundColor = color;
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();
        labelCell.textContent = label;
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '10px';
    });

    container.appendChild(table);
    return container;
}

    function createTurnoutChangeLegend() {
        const container = document.createElement('div');

        const title = document.createElement('div');
        title.textContent = 'Turnout change';
        title.style.fontWeight = 'bold';
        title.style.marginBottom = '5px';
        title.style.textAlign = 'center';
        container.appendChild(title);

        const noteDiv = document.createElement('div');
        noteDiv.style.fontSize = '8px';
        noteDiv.style.marginBottom = '5px';
        noteDiv.style.color = '#777';
        noteDiv.style.textAlign = 'center';

        if (campaignTrail_temp.TurnoutSystem) {
            noteDiv.textContent = '(% change from baseline turnout)';
        } else {
            noteDiv.textContent = '(estimated from results)';
        }
        container.appendChild(noteDiv);

        const table = document.createElement('table');
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';

        const ranges = [
            { color: "#006400", label: ">10% (Major increase)" },
            { color: "#228B22", label: "7.5-10% (Large increase)" },
            { color: "#2E8B57", label: "5-7.5% (Significant)" },
            { color: "#3CB371", label: "2.5-5% (Moderate)" },
            { color: "#90EE90", label: "1-2.5% (Minor increase)" },
            { color: "#F5F5F5", label: "±1% (Minimal change)" },
            { color: "#FFA07A", label: "-1 to -2.5% (Minor drop)" },
            { color: "#FF6347", label: "-2.5 to -5% (Moderate)" },
            { color: "#FF0000", label: "-5 to -7.5% (Significant)" },
            { color: "#B22222", label: "-7.5 to -10% (Large drop)" },
            { color: "#8B0000", label: ">10% (Major decrease)" }
        ];

        ranges.forEach(({color, label}) => {
            const row = table.insertRow();

            const colorCell = row.insertCell();
            colorCell.style.width = '16px';
            colorCell.style.height = '12px';
            colorCell.style.backgroundColor = color;
            colorCell.style.border = '1px solid #ddd';

            const labelCell = row.insertCell();
            labelCell.textContent = label;
            labelCell.style.paddingLeft = '6px';
            labelCell.style.fontSize = '10px';
        });

        container.appendChild(table);
        return container;
    }

function createCoalitionBuilderLegend() {
    if (!coalitionResults || !coalitionResults.states) return null;

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (coalitionCandidateIndex >= candidates.length) return null;
    const candidate = candidates[coalitionCandidateIndex];

    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = `${candidate.fields.last_name} Coalition (${Math.round(coalitionVoteShare * 100)}%)`;
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;
    const totalEV = coalitionResults.totalElectoralVotes;
    const tippingPoint = coalitionResults.tippingPointState;
    const isWinning = totalEV >= winningThreshold;

    let statesFlipped = 0;
    let statesLost = 0;
    for (const stateAbbr in coalitionResults.states) {
        const stateData = coalitionResults.states[stateAbbr];
        const originalWinner = campaignTrail_temp.final_state_results
            .find(sr => sr.abbr === stateAbbr)?.result[0]?.candidate;

        if (stateData.wouldWin && originalWinner !== candidate.pk) {
            statesFlipped++;
        } else if (!stateData.wouldWin && originalWinner === candidate.pk) {
            statesLost++;
        }
    }

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = isWinning ? '#006400' : '#8B0000';
    statsDiv.style.fontWeight = 'bold';

    let statsText = `Electoral Votes: ${totalEV}/${winningThreshold}`;
    if (statesFlipped > 0) statsText += ` | Flipped: ${statesFlipped}`;
    if (statesLost > 0) statsText += ` | Lost: ${statesLost}`;

    statsDiv.textContent = statsText;
    container.appendChild(statsDiv);

    const originalWins = campaignTrail_temp.final_state_results.filter(sr => 
        sr.result_time <= 500 && sr.result.length > 0 && sr.result[0].candidate === candidate.pk
    ).length;

    const projectedWins = Object.values(coalitionResults.states).filter(s => s.wouldWin).length;
    const netStateChange = projectedWins - originalWins;

    const swingDiv = document.createElement('div');
    swingDiv.style.fontSize = '8px';
    swingDiv.style.marginBottom = '5px';
    swingDiv.style.textAlign = 'center';
    swingDiv.style.color = '#555';

    if (netStateChange > 0) {
        swingDiv.textContent = `Flips ${netStateChange} states from current results`;
    } else if (netStateChange < 0) {
        swingDiv.textContent = `Loses ${Math.abs(netStateChange)} currently won states`;
    } else {
        swingDiv.textContent = 'Same states as current results';
    }

    container.appendChild(swingDiv);

    if (!isWinning && coalitionResults.mostCompetitiveLosses && coalitionResults.mostCompetitiveLosses.length > 0) {
        const targetsDiv = document.createElement('div');
        targetsDiv.style.fontSize = '8px';
        targetsDiv.style.marginBottom = '5px';
        targetsDiv.style.textAlign = 'center';
        targetsDiv.style.color = '#666';
        targetsDiv.style.fontStyle = 'italic';

        const topTargets = coalitionResults.mostCompetitiveLosses.slice(0, 3);
        const targetNames = topTargets.map(t => t.abbr).join(', ');
        targetsDiv.textContent = `Best targets: ${targetNames}`;

        container.appendChild(targetsDiv);
    }

    if (coalitionMode === 'performance') {

    const performanceValues = [];
    let minPerformance = 1;
    let maxPerformance = 0;
    let totalPerformance = 0;
    let count = 0;

    for (const stateAbbr in coalitionResults.states) {
        const stateData = coalitionResults.states[stateAbbr];
        const performance = stateData.newVoteShare;

        performanceValues.push(performance);
        minPerformance = Math.min(minPerformance, performance);
        maxPerformance = Math.max(maxPerformance, performance);
        totalPerformance += performance;
        count++;
    }

    const avgPerformance = count > 0 ? totalPerformance / count : 0;

    performanceValues.sort((a, b) => a - b);
    const p10 = calculatePercentile(performanceValues, 10);
    const p90 = calculatePercentile(performanceValues, 90);

    const coalitionCandidateData = {
        max: maxPerformance,
        min: minPerformance,
        avg: avgPerformance,
        p10: p10,
        p90: p90,
        percentiles: performanceValues
    };

    const coalitionThresholds = getCoalitionPerformanceThresholds(coalitionCandidateData);

    const perfStatsDiv = document.createElement('div');
    perfStatsDiv.style.fontSize = '9px';
    perfStatsDiv.style.marginBottom = '5px';
    perfStatsDiv.style.textAlign = 'center';
    perfStatsDiv.style.color = '#555';
    perfStatsDiv.textContent = `Coalition Best: ${formatThreshold(maxPerformance)} | Avg: ${formatThreshold(avgPerformance)}`;
    container.appendChild(perfStatsDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    for (let i = 0; i < coalitionThresholds.length; i++) {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';
        colorCell.style.backgroundColor = blendPerformanceColor(
            candidate.fields.color_hex, 
            coalitionThresholds[i],
            coalitionCandidateData
        );
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();

        let labelText;
        if (i === 0) {

            labelText = formatThreshold(coalitionThresholds[i]) + '+';
        } else if (i === coalitionThresholds.length - 1) {

            labelText = 'Up to ' + formatThreshold(coalitionThresholds[i]);
        } else {

            labelText = formatThreshold(coalitionThresholds[i]) + ' - ' + formatThreshold(coalitionThresholds[i-1]);
        }

        labelCell.textContent = labelText;
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '10px';
    }

    container.appendChild(table);

    } else if (coalitionMode === 'solid') {

        const table = document.createElement('table');
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';

        const legendItems = [
            { color: candidate.fields.color_hex, label: `${candidate.fields.last_name} wins` },
        ];

        legendItems.forEach(({color, label}) => {
            const row = table.insertRow();

            const colorCell = row.insertCell();
            colorCell.style.width = '16px';
            colorCell.style.height = '12px';
            colorCell.style.backgroundColor = color;
            colorCell.style.border = '1px solid #ddd';

            const labelCell = row.insertCell();
            labelCell.textContent = label;
            labelCell.style.paddingLeft = '6px';
            labelCell.style.fontSize = '10px';
        });

        container.appendChild(table);
    } else {

        const table = document.createElement('table');
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';

        const marginRanges = [
            { range: ">15% (Safe)", margin: 0.20 },
            { range: "10-15% (Solid)", margin: 0.12 },
            { range: "5-10% (Likely)", margin: 0.07 },
            { range: "1-5% (Lean)", margin: 0.03 },
            { range: "<1% (Tossup)", margin: 0.005 }
        ];

        marginRanges.forEach(({range, margin}) => {
            const row = table.insertRow();

            const colorCell = row.insertCell();
            colorCell.style.width = '16px';
            colorCell.style.height = '11px';
            colorCell.style.backgroundColor = blendMarginColor(candidate.fields.color_hex, margin);
            colorCell.style.border = '1px solid #ddd';

            const labelCell = row.insertCell();
            labelCell.textContent = range;
            labelCell.style.paddingLeft = '6px';
            labelCell.style.fontSize = '10px';
        });

        const noWinRow = table.insertRow();
        const noWinColorCell = noWinRow.insertCell();
        noWinColorCell.style.width = '16px';
        noWinColorCell.style.height = '11px';
        noWinColorCell.style.backgroundColor = "#E0E0E0";
        noWinColorCell.style.border = '1px solid #ddd';

        const noWinLabelCell = noWinRow.insertCell();
        noWinLabelCell.textContent = "Does not win";
        noWinLabelCell.style.paddingLeft = '6px';
        noWinLabelCell.style.fontSize = '10px';

        container.appendChild(table);
    }

    return container;
}

function createVoteShareLegend() {
    const container = document.createElement('div');
    container.style.paddingRight = '5px';

    const topCandidates = getTopCandidates();

    const title = document.createElement('div');
    title.textContent = 'Winner vote share';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    let totalVoteShare = 0;
    let voteShareCount = 0;
    let weakestWin = { share: 1.0, state: '', candidate: null };

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length > 0) {
            const winnerVoteShare = stateResult.result[0].percent;
            const winnerId = stateResult.result[0].candidate;

            totalVoteShare += winnerVoteShare;
            voteShareCount++;

            if (winnerVoteShare < weakestWin.share) {
                weakestWin.share = winnerVoteShare;
                weakestWin.state = stateResult.abbr;
                weakestWin.candidate = winnerId;
            }
        }
    });

    const avgVoteShare = voteShareCount > 0 ? totalVoteShare / voteShareCount : 0;

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';

    if (voteShareCount > 0) {
        const avgPercent = Math.round(avgVoteShare * 100);
        const weakestPercent = Math.round(weakestWin.share * 100);
        let statsText = `Average winner share: ${avgPercent}% | Weakest win: ${weakestWin.state} (${weakestPercent}%)`;
        statsDiv.textContent = statsText;
    } else {
        statsDiv.textContent = 'No results available';
    }

    container.appendChild(statsDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const candidateVoteShares = {};
    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length > 0) {
            const winnerId = stateResult.result[0].candidate;
            const voteShare = stateResult.result[0].percent;

            if (!candidateVoteShares[winnerId]) {
                candidateVoteShares[winnerId] = [];
            }
            candidateVoteShares[winnerId].push(voteShare);
        }
    });

    topCandidates.forEach(({candidate, pk}) => {
        if (!candidateVoteShares[pk] || candidateVoteShares[pk].length === 0) return;

        const nameRow = table.insertRow();
        const nameCell = nameRow.insertCell();
        nameCell.colSpan = 2;
        nameCell.style.paddingTop = '4px';
        nameCell.style.paddingBottom = '2px';

        const colorSpan = document.createElement('span');
        colorSpan.style.display = 'inline-block';
        colorSpan.style.width = '12px';
        colorSpan.style.height = '12px';
        colorSpan.style.backgroundColor = candidate.fields.color_hex;
        colorSpan.style.marginRight = '4px';
        colorSpan.style.border = '1px solid #999';

        nameCell.appendChild(colorSpan);
        nameCell.appendChild(document.createTextNode(candidate.fields.last_name));
        nameCell.style.fontWeight = 'bold';

        const voteShareRanges = [
            { min: 0.90, max: 1.00, label: "90-100%" },
            { min: 0.80, max: 0.90, label: "80-90%" },
            { min: 0.70, max: 0.80, label: "70-80%" },
            { min: 0.60, max: 0.70, label: "60-70%" },
            { min: 0.50, max: 0.60, label: "50-60%" },
            { min: 0.40, max: 0.50, label: "40-50%" },
            { min: 0.30, max: 0.40, label: "30-40%" },
            { min: 0.20, max: 0.30, label: "20-30%" },
            { min: 0.00, max: 0.20, label: "0-20%" }
        ];

        const voteShares = candidateVoteShares[pk];
        const minVoteShare = Math.min(...voteShares);
        const maxVoteShare = Math.max(...voteShares);

        const relevantRanges = voteShareRanges.filter(range => {
            return voteShares.some(share => share >= range.min && share < range.max) ||
                   (range.min === 0.90 && voteShares.some(share => share >= range.min));
        });

        relevantRanges.forEach(({min, max, label}) => {
            const row = table.insertRow();

            const colorCell = row.insertCell();
            colorCell.style.width = '16px';
            colorCell.style.height = '11px';

            const midpoint = min === 0.90 ? Math.max(0.95, maxVoteShare) : (min + max) / 2;

            colorCell.style.backgroundColor = blendVoteShareColor(candidate.fields.color_hex, midpoint);
            colorCell.style.border = '1px solid #ddd';

            const labelCell = row.insertCell();
            labelCell.textContent = label;
            labelCell.style.paddingLeft = '6px';
            labelCell.style.fontSize = '10px';
        });

        if (pk !== topCandidates[topCandidates.length - 1].pk) {
            const spacerRow = table.insertRow();
            const spacerCell = spacerRow.insertCell();
            spacerCell.colSpan = 2;
            spacerCell.style.height = '5px';
        }
    });

    container.appendChild(table);
    return container;
}

function updateControls() {
    $('#map_controls').remove();

    const controls = document.createElement('div');
    controls.id = 'map_controls';
    controls.style.position = 'absolute';
    controls.style.background = 'rgba(255, 255, 255, 0.92)';
    controls.style.border = '1px solid #aaa';
    controls.style.padding = '8px';
    controls.style.borderRadius = '4px';
    controls.style.boxShadow = '0 1px 4px rgba(0,0,0,0.2)';
    controls.style.zIndex = '1000';
    controls.style.width = '180px';

    const container = document.querySelector('.container');
    const mapContainer = document.getElementById('map_container');

    if (container && mapContainer) {
        const containerRect = container.getBoundingClientRect();
        const mapRect = mapContainer.getBoundingClientRect();

        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
        const mapAbsoluteTop = mapRect.top + scrollTop;

        controls.style.left = Math.max(20, containerRect.left - 200) + 'px';
        controls.style.top = mapAbsoluteTop + 'px';
    } else if (container) {
        const containerRect = container.getBoundingClientRect();
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;

        controls.style.left = Math.max(20, containerRect.left - 200) + 'px';
        controls.style.top = Math.max(20, containerRect.top + scrollTop + 200) + 'px';
    } else {

        controls.style.top = '200px';
        controls.style.left = '20px';
    }

    const controlsHandle = document.createElement('div');
    controlsHandle.style.height = '20px';
    controlsHandle.style.marginBottom = '8px';
    controlsHandle.style.display = 'flex';
    controlsHandle.style.alignItems = 'center';
    controlsHandle.style.justifyContent = 'center';
    controlsHandle.style.background = 'linear-gradient(135deg, #f0f0f0 0%, #e0e0e0 100%)';
    controlsHandle.style.borderBottom = '1px solid #ccc';
    controlsHandle.style.cursor = 'move';
    controlsHandle.style.marginLeft = '-8px';
    controlsHandle.style.marginRight = '-8px';
    controlsHandle.style.marginTop = '-8px';
    controlsHandle.style.borderRadius = '4px 4px 0 0';

    const dragIndicator = document.createElement('span');
    dragIndicator.textContent = '⋮⋮';
    dragIndicator.style.color = '#999';
    dragIndicator.style.fontSize = '12px';
    dragIndicator.style.letterSpacing = '2px';
    controlsHandle.appendChild(dragIndicator);

    controls.appendChild(controlsHandle);

    const modeSelector = document.createElement('select');
    modeSelector.id = 'visualization_mode';
    modeSelector.style.marginBottom = '8px';
    modeSelector.style.width = '100%';
    modeSelector.style.padding = '4px';

    const modeOptions = [
    { value: VISUALIZATION_MODES.SOLID, text: 'Solid colors' },
    { value: VISUALIZATION_MODES.MARGINS, text: 'Margin of victory' },
    { value: VISUALIZATION_MODES.VOTE_SHARE, text: 'Winner vote share' },
    { value: VISUALIZATION_MODES.CANDIDATE_STRENGTH, text: 'Candidate performance' },
    { value: VISUALIZATION_MODES.COMPETITIVENESS, text: 'Race competitiveness' },
    { value: VISUALIZATION_MODES.TURNOUT_CHANGE, text: 'Turnout change' },
    { value: VISUALIZATION_MODES.TIPPING_POINT, text: 'Tipping point path' },
    { value: VISUALIZATION_MODES.ISSUE_STANCE, text: 'Issue stance' },
    { value: VISUALIZATION_MODES.ISSUE_WEIGHT, text: 'Issue importance' },
    { value: VISUALIZATION_MODES.CANDIDATE_ISSUE_ALIGNMENT, text: 'Issue alignment' },
    { value: VISUALIZATION_MODES.COALITION_BUILDER, text: 'Coalition builder' },
    { value: VISUALIZATION_MODES.CANDIDATE_COMBINER, text: 'Candidate combiner' }
];

    modeOptions.forEach(option => {
        const optionEl = document.createElement('option');
        optionEl.value = option.value;
        optionEl.textContent = option.text;
        if (option.value === currentMode) {
            optionEl.selected = true;
        }
        modeSelector.appendChild(optionEl);
    });

    controls.appendChild(modeSelector);

    const candidateContainer = document.createElement('div');
    candidateContainer.id = 'candidate_selector_container';
    candidateContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_STRENGTH ? 'block' : 'none';

    const candidateSelector = document.createElement('select');
    candidateSelector.id = 'candidate_selector';
    candidateSelector.style.width = '100%';
    candidateSelector.style.padding = '4px';

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    candidates.forEach((candidate, idx) => {
        const option = document.createElement('option');
        option.value = idx;
        option.textContent = candidate.fields.last_name;
        if (idx === selectedCandidateIndex) {
            option.selected = true;
        }
        candidateSelector.appendChild(option);
    });

    candidateContainer.appendChild(candidateSelector);
    controls.appendChild(candidateContainer);

    const coalitionContainer = document.createElement('div');
    coalitionContainer.id = 'coalition_controls_container';
    coalitionContainer.style.display = currentMode === VISUALIZATION_MODES.COALITION_BUILDER ? 'block' : 'none';
    coalitionContainer.style.marginBottom = '8px';

    const coalitionCandidateSelector = document.createElement('select');
    coalitionCandidateSelector.id = 'coalition_candidate_selector';
    coalitionCandidateSelector.style.width = '100%';
    coalitionCandidateSelector.style.padding = '4px';
    coalitionCandidateSelector.style.marginBottom = '4px';

    candidates.forEach((candidate, idx) => {
        const option = document.createElement('option');
        option.value = idx;
        option.textContent = candidate.fields.last_name;
        if (idx === coalitionCandidateIndex) {
            option.selected = true;
        }
        coalitionCandidateSelector.appendChild(option);
    });

    coalitionContainer.appendChild(coalitionCandidateSelector);
    candidateContainer.appendChild(candidateSelector);

    const perfModeToggle = document.createElement('button');
    perfModeToggle.textContent = candidatePerformanceMode === 'absolute' ? 'Show Relative to National' : 'Show Absolute Performance';
    perfModeToggle.style.fontSize = '10px';
    perfModeToggle.style.padding = '2px 8px';
    perfModeToggle.style.cursor = 'pointer';
    perfModeToggle.style.backgroundColor = '#f0f0f0';
    perfModeToggle.style.border = '1px solid #ccc';
    perfModeToggle.style.borderRadius = '3px';
    perfModeToggle.style.width = '100%';
    perfModeToggle.style.marginTop = '4px';

    perfModeToggle.addEventListener('click', function() {
        candidatePerformanceMode = candidatePerformanceMode === 'absolute' ? 'relative' : 'absolute';
        this.textContent = candidatePerformanceMode === 'absolute' ? 'Show Relative to National' : 'Show Absolute Performance';
        updateMapStyles();
        updateLegend();
    });

    candidateContainer.appendChild(perfModeToggle);

    controls.appendChild(candidateContainer);

const currentCandidateResult = campaignTrail_temp.final_overall_results
    .find(r => r.candidate === candidates[coalitionCandidateIndex]?.pk);
const totalNationalVotes = campaignTrail_temp.final_overall_results
    .reduce((sum, r) => sum + r.popular_votes, 0);
const actualVoteShare = currentCandidateResult && totalNationalVotes > 0 ? 
    currentCandidateResult.popular_votes / totalNationalVotes : 0.35;

if (Math.abs(coalitionVoteShare - 0.5) < 0.01) { 
    coalitionVoteShare = actualVoteShare;
}

const sliderContainer = document.createElement('div');
sliderContainer.style.marginBottom = '4px';

const sliderLabel = document.createElement('div');
sliderLabel.style.fontSize = '11px';
sliderLabel.style.marginBottom = '3px';
sliderLabel.style.textAlign = 'center';

const voteShareDisplay = document.createElement('span');
voteShareDisplay.style.cursor = 'pointer';
voteShareDisplay.style.textDecoration = 'underline';
voteShareDisplay.style.color = '#0066cc';
voteShareDisplay.textContent = `${(coalitionVoteShare * 100).toFixed(1)}%`;

const currentDisplay = document.createElement('span');
currentDisplay.textContent = ` (Current: ${(actualVoteShare * 100).toFixed(1)}%)`;

sliderLabel.appendChild(document.createTextNode('Vote Share: '));
sliderLabel.appendChild(voteShareDisplay);
sliderLabel.appendChild(currentDisplay);

const directInput = document.createElement('input');
directInput.type = 'number';
directInput.min = '0';
directInput.max = '100';
directInput.step = '0.1';
directInput.style.width = '50px';
directInput.style.fontSize = '11px';
directInput.style.textAlign = 'center';
directInput.style.display = 'none';
directInput.style.position = 'absolute';
directInput.style.zIndex = '1001';

voteShareDisplay.addEventListener('click', function(e) {
    e.stopPropagation();

    const rect = voteShareDisplay.getBoundingClientRect();
    directInput.style.left = rect.left + 'px';
    directInput.style.top = rect.top + 'px';
    directInput.style.display = 'block';
    directInput.value = (coalitionVoteShare * 100).toFixed(1);

    voteShareDisplay.style.visibility = 'hidden';

    document.body.appendChild(directInput);
    directInput.focus();
    directInput.select();
});

function finishDirectEdit(updateValue = true) {
    if (updateValue) {
        let newPercent = parseFloat(directInput.value);
        if (!isNaN(newPercent)) {
            newPercent = Math.max(0, Math.min(100, newPercent)); 
            coalitionVoteShare = newPercent / 100;
            voteShareSlider.value = coalitionVoteShare;

            voteShareDisplay.textContent = `${newPercent.toFixed(1)}%`;

            clearTimeout(updateTimeout);
            updateTimeout = setTimeout(() => {
                updateMapStyles();
                updateLegend();
            }, 50);
        }
    }

    voteShareDisplay.style.visibility = 'visible';
    if (directInput.parentNode) {
        directInput.parentNode.removeChild(directInput);
    }
    directInput.style.display = 'none';
}

directInput.addEventListener('blur', () => finishDirectEdit(true));
directInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        finishDirectEdit(true);
    } else if (e.key === 'Escape') {
        finishDirectEdit(false);
    }
});

document.addEventListener('click', function(e) {
    if (directInput.style.display === 'block' && !directInput.contains(e.target)) {
        finishDirectEdit(false);
    }
});

sliderContainer.appendChild(sliderLabel);
coalitionContainer.appendChild(sliderContainer);

const voteShareSlider = document.createElement('input');
voteShareSlider.type = 'range';
voteShareSlider.id = 'coalition_vote_share_slider';
voteShareSlider.min = '0';
voteShareSlider.max = '1';
voteShareSlider.step = '0.001'; 
voteShareSlider.value = coalitionVoteShare;
voteShareSlider.style.width = '100%';
voteShareSlider.style.marginBottom = '4px';
coalitionContainer.appendChild(voteShareSlider);

    const coalitionModeSelector = document.createElement('select');
    coalitionModeSelector.id = 'coalition_mode_selector';
    coalitionModeSelector.style.width = '100%';
    coalitionModeSelector.style.padding = '4px';

    const coalitionModeOptions = [
    { value: 'solid', text: 'Solid colors' },
    { value: 'margins', text: 'Projected margins' },
    { value: 'performance', text: 'Candidate performance' }
];

    coalitionModeOptions.forEach(option => {
        const optionEl = document.createElement('option');
        optionEl.value = option.value;
        optionEl.textContent = option.text;
        if (option.value === coalitionMode) {
            optionEl.selected = true;
        }
        coalitionModeSelector.appendChild(optionEl);
    });

    coalitionContainer.appendChild(coalitionModeSelector);
    controls.appendChild(coalitionContainer);

    const combinerContainer = document.createElement('div');
combinerContainer.id = 'combiner_controls_container';
combinerContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_COMBINER ? 'block' : 'none';
combinerContainer.style.marginBottom = '8px';

if (candidates.length >= 4) {
    const headToHeadToggle = document.createElement('button');
    headToHeadToggle.textContent = headToHeadMode ? 'Switch to Single Team' : 'Head-to-Head Mode';
    headToHeadToggle.style.fontSize = '10px';
    headToHeadToggle.style.padding = '2px 8px';
    headToHeadToggle.style.cursor = 'pointer';
    headToHeadToggle.style.backgroundColor = headToHeadMode ? '#e6f3ff' : '#f0f0f0';
    headToHeadToggle.style.border = '1px solid #ccc';
    headToHeadToggle.style.borderRadius = '3px';
    headToHeadToggle.style.width = '100%';
    headToHeadToggle.style.marginBottom = '6px';

    headToHeadToggle.addEventListener('click', function() {
        headToHeadMode = !headToHeadMode;
        this.textContent = headToHeadMode ? 'Switch to Single Team' : 'Head-to-Head Mode';
        this.style.backgroundColor = headToHeadMode ? '#e6f3ff' : '#f0f0f0';

        document.getElementById('single_team_container').style.display = headToHeadMode ? 'none' : 'block';
        document.getElementById('head_to_head_container').style.display = headToHeadMode ? 'block' : 'none';

        updateMapStyles();
        updateLegend();
    });

    combinerContainer.appendChild(headToHeadToggle);
}

const singleTeamContainer = document.createElement('div');
singleTeamContainer.id = 'single_team_container';
singleTeamContainer.style.display = headToHeadMode ? 'none' : 'block';

const combinerModeToggle = document.createElement('button');
combinerModeToggle.textContent = combinerMode === 'two' ? 'Combine 3 Candidates' : 'Combine 2 Candidates';
combinerModeToggle.style.fontSize = '10px';
combinerModeToggle.style.padding = '2px 8px';
combinerModeToggle.style.cursor = 'pointer';
combinerModeToggle.style.backgroundColor = '#f0f0f0';
combinerModeToggle.style.border = '1px solid #ccc';
combinerModeToggle.style.borderRadius = '3px';
combinerModeToggle.style.width = '100%';
combinerModeToggle.style.marginBottom = '6px';

combinerModeToggle.addEventListener('click', function() {
    combinerMode = combinerMode === 'two' ? 'three' : 'two';
    this.textContent = combinerMode === 'two' ? 'Combine 3 Candidates' : 'Combine 2 Candidates';

    document.getElementById('combiner_third_container').style.display = 
        combinerMode === 'three' ? 'block' : 'none';

    if (combinerMode === 'two') {
        combinedCandidateIndex3 = -1;
    } else if (combinerMode === 'three' && combinedCandidateIndex3 === -1) {
        for (let i = 0; i < candidates.length; i++) {
            if (i !== combinedCandidateIndex1 && i !== combinedCandidateIndex2) {
                combinedCandidateIndex3 = i;
                document.getElementById('combiner_candidate_selector3').value = i;
                break;
            }
        }
    }

    updateMapStyles();
    updateLegend();
});

singleTeamContainer.appendChild(combinerModeToggle);

const combinerLabel1 = document.createElement('div');
combinerLabel1.style.fontSize = '11px';
combinerLabel1.style.marginBottom = '3px';
combinerLabel1.textContent = 'Primary candidate:';
singleTeamContainer.appendChild(combinerLabel1);

const combinerCandidateSelector1 = document.createElement('select');
combinerCandidateSelector1.id = 'combiner_candidate_selector1';
combinerCandidateSelector1.style.width = '100%';
combinerCandidateSelector1.style.padding = '4px';
combinerCandidateSelector1.style.marginBottom = '4px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === combinedCandidateIndex1) option.selected = true;
    combinerCandidateSelector1.appendChild(option);
});

singleTeamContainer.appendChild(combinerCandidateSelector1);

const combinerLabel2 = document.createElement('div');
combinerLabel2.style.fontSize = '11px';
combinerLabel2.style.marginBottom = '3px';
combinerLabel2.textContent = 'Combine with:';
singleTeamContainer.appendChild(combinerLabel2);

const combinerCandidateSelector2 = document.createElement('select');
combinerCandidateSelector2.id = 'combiner_candidate_selector2';
combinerCandidateSelector2.style.width = '100%';
combinerCandidateSelector2.style.padding = '4px';
combinerCandidateSelector2.style.marginBottom = '4px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === combinedCandidateIndex2) option.selected = true;
    combinerCandidateSelector2.appendChild(option);
});

singleTeamContainer.appendChild(combinerCandidateSelector2);

const thirdCandidateContainer = document.createElement('div');
thirdCandidateContainer.id = 'combiner_third_container';
thirdCandidateContainer.style.display = combinerMode === 'three' ? 'block' : 'none';

const combinerLabel3 = document.createElement('div');
combinerLabel3.style.fontSize = '11px';
combinerLabel3.style.marginBottom = '3px';
combinerLabel3.textContent = 'Also combine with:';
thirdCandidateContainer.appendChild(combinerLabel3);

const combinerCandidateSelector3 = document.createElement('select');
combinerCandidateSelector3.id = 'combiner_candidate_selector3';
combinerCandidateSelector3.style.width = '100%';
combinerCandidateSelector3.style.padding = '4px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === combinedCandidateIndex3) option.selected = true;
    combinerCandidateSelector3.appendChild(option);
});

thirdCandidateContainer.appendChild(combinerCandidateSelector3);
singleTeamContainer.appendChild(thirdCandidateContainer);

combinerContainer.appendChild(singleTeamContainer);

const headToHeadContainer = document.createElement('div');
headToHeadContainer.id = 'head_to_head_container';
headToHeadContainer.style.display = headToHeadMode ? 'block' : 'none';

const team1Label = document.createElement('div');
team1Label.style.fontSize = '11px';
team1Label.style.marginBottom = '3px';
team1Label.style.fontWeight = 'bold';
team1Label.textContent = 'Team 1:';
headToHeadContainer.appendChild(team1Label);

const team1Candidate1 = document.createElement('select');
team1Candidate1.id = 'head_to_head_team1_candidate1';
team1Candidate1.style.width = '100%';
team1Candidate1.style.padding = '4px';
team1Candidate1.style.marginBottom = '2px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === headToHeadTeam1Index1) option.selected = true;
    team1Candidate1.appendChild(option);
});

headToHeadContainer.appendChild(team1Candidate1);

const team1Candidate2 = document.createElement('select');
team1Candidate2.id = 'head_to_head_team1_candidate2';
team1Candidate2.style.width = '100%';
team1Candidate2.style.padding = '4px';
team1Candidate2.style.marginBottom = '6px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === headToHeadTeam1Index2) option.selected = true;
    team1Candidate2.appendChild(option);
});

headToHeadContainer.appendChild(team1Candidate2);

const team2Label = document.createElement('div');
team2Label.style.fontSize = '11px';
team2Label.style.marginBottom = '3px';
team2Label.style.fontWeight = 'bold';
team2Label.textContent = 'Team 2:';
headToHeadContainer.appendChild(team2Label);

const team2Candidate1 = document.createElement('select');
team2Candidate1.id = 'head_to_head_team2_candidate1';
team2Candidate1.style.width = '100%';
team2Candidate1.style.padding = '4px';
team2Candidate1.style.marginBottom = '2px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === headToHeadTeam2Index1) option.selected = true;
    team2Candidate1.appendChild(option);
});

headToHeadContainer.appendChild(team2Candidate1);

const team2Candidate2 = document.createElement('select');
team2Candidate2.id = 'head_to_head_team2_candidate2';
team2Candidate2.style.width = '100%';
team2Candidate2.style.padding = '4px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === headToHeadTeam2Index2) option.selected = true;
    team2Candidate2.appendChild(option);
});

headToHeadContainer.appendChild(team2Candidate2);

combinerContainer.appendChild(headToHeadContainer);

controls.appendChild(combinerContainer);

    const tippingPointContainer = document.createElement('div');
tippingPointContainer.id = 'tipping_point_controls_container';
tippingPointContainer.style.display = currentMode === VISUALIZATION_MODES.TIPPING_POINT ? 'block' : 'none';
tippingPointContainer.style.marginBottom = '8px';

const tippingPointLabel = document.createElement('label');
tippingPointLabel.textContent = 'Perspective: ';
tippingPointLabel.style.marginRight = '5px';
tippingPointLabel.style.fontSize = '11px';
tippingPointContainer.appendChild(tippingPointLabel);

const tippingPointCandidateSelector = document.createElement('select');
tippingPointCandidateSelector.id = 'tipping_point_candidate_selector';
tippingPointCandidateSelector.style.width = '100%';
tippingPointCandidateSelector.style.padding = '4px';

candidates.forEach((candidate, idx) => {
    const option = document.createElement('option');
    option.value = idx;
    option.textContent = candidate.fields.last_name;
    if (idx === selectedCandidateIndex) {
        option.selected = true;
    }
    tippingPointCandidateSelector.appendChild(option);
});

tippingPointContainer.appendChild(tippingPointCandidateSelector);
controls.appendChild(tippingPointContainer);

    const issueContainer = document.createElement('div');
    issueContainer.id = 'issue_selector_container';
    issueContainer.style.display = ['issue_stance', 'issue_weight', 'candidate_issue_alignment'].includes(currentMode) ? 'block' : 'none';
    issueContainer.style.marginBottom = '8px';

    const issueSelector = document.createElement('select');
    issueSelector.id = 'issue_selector';
    issueSelector.style.width = '100%';
    issueSelector.style.padding = '4px';
    issueSelector.style.marginBottom = '4px';

    if (campaignTrail_temp.issues_json) {
        campaignTrail_temp.issues_json.forEach((issue, idx) => {
            const option = document.createElement('option');
            option.value = idx;
            option.textContent = issue.fields.name;
            if (idx === selectedIssueIndex && !showAverageIssueStance) {
                option.selected = true;
            }
            issueSelector.appendChild(option);
        });

        const averageOption = document.createElement('option');
        averageOption.value = 'average';
        averageOption.textContent = 'Average of All Issues';
        if (showAverageIssueStance) {
            averageOption.selected = true;
        }
        issueSelector.appendChild(averageOption);
    }

    issueContainer.appendChild(issueSelector);

    const issueToggleContainer = document.createElement('div');
    issueToggleContainer.style.marginBottom = '4px';

    issueSelector.addEventListener('change', function() {
        if (this.value === 'average') {
            showAverageIssueStance = true;
            selectedIssueIndex = 0; 
        } else {
            showAverageIssueStance = false;
            selectedIssueIndex = parseInt(this.value);
        }

        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

    modeSelector.addEventListener('change', function() {
        currentMode = this.value;
        candidateContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_STRENGTH ? 'block' : 'none';
        coalitionContainer.style.display = currentMode === VISUALIZATION_MODES.COALITION_BUILDER ? 'block' : 'none';
        combinerContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_COMBINER ? 'block' : 'none';

        issueContainer.style.display = ['issue_stance', 'issue_weight', 'candidate_issue_alignment'].includes(currentMode) ? 'block' : 'none';

        alignmentCandidateContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_ISSUE_ALIGNMENT ? 'block' : 'none';

        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

const alignmentCandidateContainer = document.createElement('div');
    alignmentCandidateContainer.id = 'alignment_candidate_container';
    alignmentCandidateContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_ISSUE_ALIGNMENT ? 'block' : 'none';

    const modeToggleContainer = document.createElement('div');
    modeToggleContainer.style.marginBottom = '4px';
    modeToggleContainer.style.textAlign = 'center';

    const modeToggle = document.createElement('button');
    modeToggle.textContent = alignmentComparisonMode === 'single' ? 'Compare Multiple' : 'Single View';
    modeToggle.style.fontSize = '10px';
    modeToggle.style.padding = '2px 8px';
    modeToggle.style.cursor = 'pointer';
    modeToggle.style.backgroundColor = '#f0f0f0';
    modeToggle.style.border = '1px solid #ccc';
    modeToggle.style.borderRadius = '3px';

    modeToggle.addEventListener('click', function() {
        alignmentComparisonMode = alignmentComparisonMode === 'single' ? 'comparison' : 'single';
        this.textContent = alignmentComparisonMode === 'single' ? 'Compare Multiple' : 'Single View';

        document.getElementById('single_alignment_container').style.display = 
            alignmentComparisonMode === 'single' ? 'block' : 'none';
        document.getElementById('comparison_alignment_container').style.display = 
            alignmentComparisonMode === 'comparison' ? 'block' : 'none';

        updateMapStyles();
        updateLegend();
    });

    modeToggleContainer.appendChild(modeToggle);
    alignmentCandidateContainer.appendChild(modeToggleContainer);

    const singleAlignmentContainer = document.createElement('div');
    singleAlignmentContainer.id = 'single_alignment_container';
    singleAlignmentContainer.style.display = alignmentComparisonMode === 'single' ? 'block' : 'none';

    const alignmentCandidateSelector = document.createElement('select');
    alignmentCandidateSelector.id = 'alignment_candidate_selector';
    alignmentCandidateSelector.style.width = '100%';
    alignmentCandidateSelector.style.padding = '4px';

    candidates.forEach((candidate, idx) => {
        const option = document.createElement('option');
        option.value = idx;
        option.textContent = candidate.fields.last_name + ' Alignment';
        if (idx === selectedAlignmentCandidateIndex) {
            option.selected = true;
        }
        alignmentCandidateSelector.appendChild(option);
    });

    singleAlignmentContainer.appendChild(alignmentCandidateSelector);
    alignmentCandidateContainer.appendChild(singleAlignmentContainer);

    const comparisonContainer = document.createElement('div');
comparisonContainer.id = 'comparison_alignment_container';
comparisonContainer.style.display = alignmentComparisonMode === 'comparison' ? 'block' : 'none';
comparisonContainer.style.fontSize = '12px';

const comparisonLabel = document.createElement('div');
comparisonLabel.textContent = `Select candidates (max ${Math.min(candidates.length, 8)}):`;
comparisonLabel.style.marginBottom = '3px';
comparisonLabel.style.fontWeight = 'bold';
comparisonContainer.appendChild(comparisonLabel);

selectedComparisonCandidates = selectedComparisonCandidates.filter(idx => idx < candidates.length);

if (selectedComparisonCandidates.length === 0) {
    selectedComparisonCandidates = [0, 1].filter(idx => idx < candidates.length);
}

candidates.forEach((candidate, idx) => {
    const checkContainer = document.createElement('div');
    checkContainer.style.marginBottom = '2px';
    checkContainer.style.display = 'flex';
    checkContainer.style.alignItems = 'center';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `cand_check_${idx}`;
    checkbox.value = idx;
    checkbox.checked = selectedComparisonCandidates.includes(idx);
    checkbox.style.marginRight = '4px';

    checkbox.addEventListener('change', function() {
        const maxCandidates = Math.min(candidates.length, 8); 

        if (this.checked) {
            if (selectedComparisonCandidates.length < maxCandidates) {
                selectedComparisonCandidates.push(idx);
                selectedComparisonCandidates.sort((a, b) => a - b); 
            } else {
                this.checked = false;
                alert(`Maximum ${maxCandidates} candidates can be compared`);
            }
        } else {
            selectedComparisonCandidates = selectedComparisonCandidates.filter(i => i !== idx);
        }

        if (selectedComparisonCandidates.length === 0) {
            selectedComparisonCandidates = [0];
            document.getElementById('cand_check_0').checked = true;
        }

        updateMapStyles();
        updateLegend();
    });

    const colorSpan = document.createElement('span');
    colorSpan.style.display = 'inline-block';
    colorSpan.style.width = '8px';
    colorSpan.style.height = '8px';
    colorSpan.style.backgroundColor = candidate.fields.color_hex;
    colorSpan.style.marginRight = '4px';
    colorSpan.style.border = '1px solid #999';

    const label = document.createElement('label');
    label.htmlFor = `cand_check_${idx}`;
    label.textContent = candidate.fields.last_name;
    label.style.cursor = 'pointer';
    label.style.flex = '1';

    checkContainer.appendChild(checkbox);
    checkContainer.appendChild(colorSpan);
    checkContainer.appendChild(label);
    comparisonContainer.appendChild(checkContainer);
});

if (candidates.length > 6) {
    const performanceNote = document.createElement('div');
    performanceNote.style.fontSize = '8px';
    performanceNote.style.color = '#666';
    performanceNote.style.fontStyle = 'italic';
    performanceNote.style.marginTop = '3px';
    performanceNote.style.textAlign = 'center';
    performanceNote.textContent = 'Comparing many candidates may slow performance';
    comparisonContainer.appendChild(performanceNote);
}

alignmentCandidateContainer.appendChild(comparisonContainer);
    issueContainer.appendChild(alignmentCandidateContainer);

    controls.appendChild(issueContainer);

    let updateTimeout;
    modeSelector.addEventListener('change', function() {
    currentMode = this.value;
    candidateContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_STRENGTH ? 'block' : 'none';
    coalitionContainer.style.display = currentMode === VISUALIZATION_MODES.COALITION_BUILDER ? 'block' : 'none';
    tippingPointContainer.style.display = currentMode === VISUALIZATION_MODES.TIPPING_POINT ? 'block' : 'none';

    issueContainer.style.display = ['issue_stance', 'issue_weight', 'candidate_issue_alignment'].includes(currentMode) ? 'block' : 'none';

    alignmentCandidateContainer.style.display = currentMode === VISUALIZATION_MODES.CANDIDATE_ISSUE_ALIGNMENT ? 'block' : 'none';

    clearTimeout(updateTimeout);
    updateTimeout = setTimeout(() => {
        updateMapStyles();
        updateLegend();
    }, 10);
});

    candidateSelector.addEventListener('change', function() {
        selectedCandidateIndex = parseInt(this.value);

        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

coalitionCandidateSelector.addEventListener('change', function() {
    coalitionCandidateIndex = parseInt(this.value);

    const newCandidateResult = campaignTrail_temp.final_overall_results
        .find(r => r.candidate === candidates[coalitionCandidateIndex]?.pk);
    const totalNationalVotes = campaignTrail_temp.final_overall_results
        .reduce((sum, r) => sum + r.popular_votes, 0);
    const newActualVoteShare = newCandidateResult && totalNationalVotes > 0 ? 
        newCandidateResult.popular_votes / totalNationalVotes : 0.35;

    coalitionVoteShare = newActualVoteShare;
    voteShareSlider.value = coalitionVoteShare;
    updateVoteShareLabel();

    updateMapStyles();
    updateLegend();
});

function updateVoteShareLabel() {
    const currentCandidateResult = campaignTrail_temp.final_overall_results
        .find(r => r.candidate === candidates[coalitionCandidateIndex]?.pk);
    const totalNationalVotes = campaignTrail_temp.final_overall_results
        .reduce((sum, r) => sum + r.popular_votes, 0);
    const actualVoteShare = currentCandidateResult && totalNationalVotes > 0 ? 
        currentCandidateResult.popular_votes / totalNationalVotes : 0.35;

    sliderLabel.innerHTML = `Vote Share: <span id="vote-share-display" style="cursor: pointer; color: #007acc; text-decoration: underline;">${(coalitionVoteShare * 100).toFixed(1)}%</span> (Current: ${(actualVoteShare * 100).toFixed(1)}%)`;

    const voteShareDisplay = document.getElementById('vote-share-display');
    if (voteShareDisplay) {
        voteShareDisplay.addEventListener('click', function() {
            const currentValue = (coalitionVoteShare * 100).toFixed(1);
            const input = document.createElement('input');
            input.type = 'number';
            input.value = currentValue;
            input.min = '0';
            input.max = '100';
            input.step = '0.1';
            input.style.width = '50px';
            input.style.fontSize = '11px';
            input.style.padding = '1px';
            input.style.border = '1px solid #ccc';
            input.style.borderRadius = '2px';

            this.replaceWith(input);
            input.focus();
            input.select();

            function finishEdit() {
                const newValue = parseFloat(input.value);
                if (!isNaN(newValue) && newValue >= 0 && newValue <= 100) {
                    coalitionVoteShare = newValue / 100;
                    voteShareSlider.value = coalitionVoteShare;
                    updateMapStyles();
                    updateLegend();
                }
                updateVoteShareLabel();
            }

            input.addEventListener('blur', finishEdit);
            input.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    finishEdit();
                }
            });
        });
    }
}

voteShareSlider.addEventListener('input', function() {
    coalitionVoteShare = parseFloat(this.value);
    updateVoteShareLabel();

    updateMapStyles();
    updateLegend();
});

coalitionModeSelector.addEventListener('change', function() {
    coalitionMode = this.value;

    updateMapStyles();
    updateLegend();
});

    issueSelector.addEventListener('change', function() {
        selectedIssueIndex = parseInt(this.value);

        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

    alignmentCandidateSelector.addEventListener('change', function() {
        selectedAlignmentCandidateIndex = parseInt(this.value);

        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

    combinerCandidateSelector1.addEventListener('change', function() {
    combinedCandidateIndex1 = parseInt(this.value);

    clearTimeout(updateTimeout);
    updateTimeout = setTimeout(() => {
        updateMapStyles();
        updateLegend();
    }, 10);
});

combinerCandidateSelector2.addEventListener('change', function() {
    combinedCandidateIndex2 = parseInt(this.value);

    clearTimeout(updateTimeout);
    updateTimeout = setTimeout(() => {
        updateMapStyles();
        updateLegend();
    }, 10);
});

combinerCandidateSelector3.addEventListener('change', function() {
    combinedCandidateIndex3 = parseInt(this.value);

    clearTimeout(updateTimeout);
    updateTimeout = setTimeout(() => {
        updateMapStyles();
        updateLegend();
    }, 10);
});

if (candidates.length >= 4) {
    team1Candidate1.addEventListener('change', function() {
        headToHeadTeam1Index1 = parseInt(this.value);
        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

    team1Candidate2.addEventListener('change', function() {
        headToHeadTeam1Index2 = parseInt(this.value);
        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

    team2Candidate1.addEventListener('change', function() {
        headToHeadTeam2Index1 = parseInt(this.value);
        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });

    team2Candidate2.addEventListener('change', function() {
        headToHeadTeam2Index2 = parseInt(this.value);
        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            updateMapStyles();
            updateLegend();
        }, 10);
    });
}

    tippingPointCandidateSelector.addEventListener('change', function() {
    selectedCandidateIndex = parseInt(this.value);

    clearTimeout(updateTimeout);
    updateTimeout = setTimeout(() => {
        updateMapStyles();
        updateLegend();
    }, 10);
});

document.getElementById('head_to_head_team1_candidate1')?.addEventListener('change', function() {
    headToHeadTeam1Index1 = parseInt(this.value);
    updateMapStyles();
    updateLegend();
});

document.getElementById('head_to_head_team1_candidate2')?.addEventListener('change', function() {
    headToHeadTeam1Index2 = parseInt(this.value);
    updateMapStyles();
    updateLegend();
});

document.getElementById('head_to_head_team2_candidate1')?.addEventListener('change', function() {
    headToHeadTeam2Index1 = parseInt(this.value);
    updateMapStyles();
    updateLegend();
});

document.getElementById('head_to_head_team2_candidate2')?.addEventListener('change', function() {
    headToHeadTeam2Index2 = parseInt(this.value);
    updateMapStyles();
    updateLegend();
});

    document.body.appendChild(controls);
    makeDraggable(controls, controlsHandle);
}
function createIssueStanceLegend(issueIndex) {
    const container = document.createElement('div');

    if (showAverageIssueStance) {

        const title = document.createElement('div');
        title.textContent = 'Average Issue Stance';
        title.style.fontWeight = 'bold';
        title.style.marginBottom = '5px';
        title.style.textAlign = 'center';
        container.appendChild(title);

        const noteDiv = document.createElement('div');
        noteDiv.style.fontSize = '9px';
        noteDiv.style.marginBottom = '5px';
        noteDiv.style.textAlign = 'center';
        noteDiv.style.color = '#666';
        noteDiv.textContent = 'Assumes 1 is most conservative and 7 is most liberal. It might not be true for some mods!';
        container.appendChild(noteDiv);

    } else {

        if (!campaignTrail_temp.issues_json || issueIndex >= campaignTrail_temp.issues_json.length) {
            return null;
        }

        const issue = campaignTrail_temp.issues_json[issueIndex];
        const title = document.createElement('div');
        title.textContent = issue.fields.name + ' Stance';
        title.style.fontWeight = 'bold';
        title.style.marginBottom = '5px';
        title.style.textAlign = 'center';
        container.appendChild(title);
    }

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const stanceColors = ["#8B0000", "#FF0000", "#FF8D1C", "#FFD700", "#32CD32", "#0000FF", "#000080"];
    const stanceLabels = showAverageIssueStance ? 
        ["1: Very Conservative", "2: Conservative", "3: Somewhat Conservative", "4: Moderate", "5: Somewhat Liberal", "6: Liberal", "7: Very Liberal"] :
        null;

    for (let stance = 1; stance <= 7; stance++) {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';
        colorCell.style.backgroundColor = stanceColors[stance - 1];
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();
        if (showAverageIssueStance) {
            labelCell.textContent = stanceLabels[stance - 1];
        } else {
            const issue = campaignTrail_temp.issues_json[issueIndex];
            const stanceField = `stance_${stance}`;
            if (issue.fields[stanceField]) {
                labelCell.textContent = `${stance}: ${issue.fields[stanceField]}`;
            } else {
                continue; 
            }
        }
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '10px';
    }

    container.appendChild(table);
    return container;
}

function getTippingPointColor(pathPosition, isRequired, deficit, pathLength, candidateColor) {

    const baseRgb = hexToRgb(candidateColor);

    const [r, g, b] = baseRgb;
    const isReddish = r > Math.max(g, b) + 50;
    const isBluish = b > Math.max(r, g) + 50;
    const isGreenish = g > Math.max(r, b) + 50;

    let colorPalette;

    if (isReddish) {

        colorPalette = [
            "#8B0000", 
            "#B22222", 
            "#DC143C", 
            "#FF4500", 
            "#FF6347", 
            "#FFA500", 
            "#FFD700"  
        ];
    } else if (isBluish) {

        colorPalette = [
            "#000080", 
            "#0000CD", 
            "#4169E1", 
            "#6A5ACD", 
            "#8A2BE2", 
            "#DA70D6", 
            "#DDA0DD"  
        ];
    } else if (isGreenish) {

        colorPalette = [
            "#006400", 
            "#228B22", 
            "#32CD32", 
            "#00CED1", 
            "#40E0D0", 
            "#48D1CC", 
            "#AFEEEE"  
        ];
    } else {

        colorPalette = [
            "#4B0082", 
            "#800080", 
            "#9932CC", 
            "#BA55D3", 
            "#DA70D6", 
            "#DDA0DD", 
            "#E6E6FA"  
        ];
    }

    let colorIndex;
    if (pathLength <= 5) {

        colorIndex = Math.min(pathPosition - 1, 4);
    } else if (pathLength <= 10) {

        const scaleFactor = 6 / (pathLength - 1);
        colorIndex = Math.min(Math.floor((pathPosition - 1) * scaleFactor), 6);
    } else {

        if (pathPosition <= 3) {
            colorIndex = pathPosition - 1; 
        } else if (pathPosition <= Math.ceil(pathLength * 0.3)) {
            colorIndex = 3; 
        } else if (pathPosition <= Math.ceil(pathLength * 0.6)) {
            colorIndex = 4; 
        } else if (pathPosition <= Math.ceil(pathLength * 0.8)) {
            colorIndex = 5; 
        } else {
            colorIndex = 6; 
        }
    }

    return colorPalette[colorIndex];
}

function calculateTippingPointPath() {
    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (selectedCandidateIndex >= candidates.length) return null;

    const candidate = candidates[selectedCandidateIndex];
    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;

    const candidateResult = campaignTrail_temp.final_overall_results.find(r => r.candidate === candidate.pk);
    const currentEVs = candidateResult ? candidateResult.electoral_votes : 0;

    if (currentEVs >= winningThreshold) {
        return null;
    }

    const neededEVs = winningThreshold - currentEVs;

    const availableStates = [];
    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length >= 2) {
            const winnerId = stateResult.result[0].candidate;
            if (winnerId !== candidate.pk) {
                const state = campaignTrail_temp.states_json.find(s => s.pk === stateResult.state);
                if (!state) return;

                const targetResult = stateResult.result.find(r => r.candidate === candidate.pk);
                const targetPercent = targetResult ? targetResult.percent : 0;
                const winnerPercent = stateResult.result[0].percent;
                const deficit = winnerPercent - targetPercent;

                availableStates.push({
                    abbr: stateResult.abbr,
                    stateId: stateResult.state,
                    electoralVotes: state.fields.electoral_votes,
                    deficit,
                    pathPosition: null,
                    isRequired: false
                });
            }
        }
    });

    availableStates.sort((a, b) => a.deficit - b.deficit);

    let runningEVs = 0;
    const requiredPath = [];
    let tippingPointState = null;

    for (const state of availableStates) {
        if (runningEVs >= neededEVs) break;

        state.pathPosition = requiredPath.length + 1;
        state.isRequired = true;
        requiredPath.push(state);
        runningEVs += state.electoralVotes;

        if (runningEVs >= neededEVs && !tippingPointState) {
            tippingPointState = state.abbr;
        }
    }

    const totalPathEVs = requiredPath.reduce((sum, state) => sum + state.electoralVotes, 0);

    return {
        candidate,
        path: requiredPath, 
        currentEVs,
        neededEVs,
        totalPathEVs,
        tippingPointState
    };
}

function createTippingPointLegend() {
    const tippingPointData = calculateTippingPointPath();
    if (!tippingPointData) {
        const container = document.createElement('div');
        const title = document.createElement('div');
        title.textContent = 'No Path to Victory';
        title.style.fontWeight = 'bold';
        title.style.textAlign = 'center';

        const note = document.createElement('div');
        note.textContent = 'This candidate has already won!';
        note.style.fontSize = '10px';
        note.style.color = '#666';
        note.style.textAlign = 'center';
        note.style.marginTop = '5px';

        container.appendChild(title);
        container.appendChild(note);
        return container;
    }

    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = `${tippingPointData.candidate.fields.last_name} Path to Victory`;
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';
    statsDiv.textContent = `Current: ${tippingPointData.currentEVs} EVs | Needs: ${tippingPointData.neededEVs} more | Path total: ${tippingPointData.totalPathEVs}`;
    container.appendChild(statsDiv);

    if (tippingPointData.tippingPointState) {
        const tippingDiv = document.createElement('div');
        tippingDiv.style.fontSize = '9px';
        tippingDiv.style.marginBottom = '5px';
        tippingDiv.style.textAlign = 'center';
        tippingDiv.style.color = '#d63384';
        tippingDiv.style.fontWeight = 'bold';
        tippingDiv.textContent = `Tipping Point State: ${tippingPointData.tippingPointState}`;
        container.appendChild(tippingDiv);
    }

    const currentDiv = document.createElement('div');
    currentDiv.style.fontSize = '10px';
    currentDiv.style.marginBottom = '8px';
    currentDiv.style.padding = '3px';
    currentDiv.style.backgroundColor = '#f9f9f9';
    currentDiv.style.border = '1px solid #ddd';

    const currentHeader = document.createElement('div');
    currentHeader.style.fontWeight = 'bold';
    currentHeader.style.marginBottom = '2px';
    currentHeader.innerHTML = `<span style="display:inline-block;width:12px;height:12px;background:${tippingPointData.candidate.fields.color_hex};border:1px solid #999;margin-right:4px;"></span>Currently Won`;
    currentDiv.appendChild(currentHeader);

    container.appendChild(currentDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';
    table.style.marginTop = '5px';

    const headerRow = table.insertRow();
    headerRow.style.backgroundColor = '#f0f0f0';
    const headerState = headerRow.insertCell();
    headerState.textContent = 'State';
    headerState.style.fontWeight = 'bold';
    headerState.style.fontSize = '9px';
    headerState.style.padding = '2px 4px';

    const headerEV = headerRow.insertCell();
    headerEV.textContent = 'EVs';
    headerEV.style.fontWeight = 'bold';
    headerEV.style.fontSize = '9px';
    headerEV.style.padding = '2px 4px';
    headerEV.style.textAlign = 'center';

    const headerDeficit = headerRow.insertCell();
    headerDeficit.textContent = 'Gap';
    headerDeficit.style.fontWeight = 'bold';
    headerDeficit.style.fontSize = '9px';
    headerDeficit.style.padding = '2px 4px';
    headerDeficit.style.textAlign = 'center';

    tippingPointData.path.forEach((state, index) => {
        const row = table.insertRow();

        const stateCell = row.insertCell();
        stateCell.style.fontSize = '9px';
        stateCell.style.padding = '2px 4px';

        const colorSpan = document.createElement('span');
        colorSpan.style.display = 'inline-block';
        colorSpan.style.width = '8px';
        colorSpan.style.height = '8px';
        colorSpan.style.backgroundColor = getTippingPointColor(
            state.pathPosition, 
            state.isRequired, 
            state.deficit, 
            tippingPointData.path.length,
            tippingPointData.candidate.fields.color_hex
        );
        colorSpan.style.marginRight = '3px';
        colorSpan.style.border = '1px solid #999';

        stateCell.appendChild(colorSpan);

        const stateText = state.abbr === tippingPointData.tippingPointState ? 
            `${state.pathPosition}. ${state.abbr} ★` : 
            `${state.pathPosition}. ${state.abbr}`;
        stateCell.appendChild(document.createTextNode(stateText));

        if (state.abbr === tippingPointData.tippingPointState) {
            stateCell.style.fontWeight = 'bold';
            stateCell.style.color = '#d63384';
        }

        const evCell = row.insertCell();
        evCell.textContent = state.electoralVotes;
        evCell.style.fontSize = '9px';
        evCell.style.padding = '2px 4px';
        evCell.style.textAlign = 'center';

        const deficitCell = row.insertCell();
        deficitCell.textContent = `${(state.deficit * 100).toFixed(1)}%`;
        deficitCell.style.fontSize = '9px';
        deficitCell.style.padding = '2px 4px';
        deficitCell.style.textAlign = 'center';
    });

    const explanationDiv = document.createElement('div');
    explanationDiv.style.fontSize = '8px';
    explanationDiv.style.marginTop = '5px';
    explanationDiv.style.color = '#666';
    explanationDiv.style.textAlign = 'center';
    explanationDiv.textContent = '★ = Tipping Point | Darker = Higher Priority';
    container.appendChild(explanationDiv);

    container.appendChild(table);

    return container;
}
function calculateCombinerResults(candidateIndex1, candidateIndex2, candidateIndex3 = -1) {
    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    const validIndices = [candidateIndex1, candidateIndex2];
    if (candidateIndex3 !== -1) validIndices.push(candidateIndex3);

    if (new Set(validIndices).size !== validIndices.length || 
        validIndices.some(idx => idx >= candidates.length || idx < 0)) {
        return {};
    }

    const candidate1 = candidates[candidateIndex1];
    const candidate2 = candidates[candidateIndex2];
    const candidate3 = candidateIndex3 !== -1 ? candidates[candidateIndex3] : null;

    const results = {};
    let totalElectoralVotes = 0;

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const stateAbbr = stateResult.abbr;
        const stateId = stateResult.state;
        const state = campaignTrail_temp.states_json.find(s => s.pk === stateId);
        const electoralVotes = state ? state.fields.electoral_votes : 0;

        const originalResults = [...stateResult.result];
        const candidate1Result = originalResults.find(r => r.candidate === candidate1.pk);
        const candidate2Result = originalResults.find(r => r.candidate === candidate2.pk);
        const candidate3Result = candidate3 ? originalResults.find(r => r.candidate === candidate3.pk) : null;

        const candidate1Votes = candidate1Result ? candidate1Result.percent : 0;
        const candidate2Votes = candidate2Result ? candidate2Result.percent : 0;
        const candidate3Votes = candidate3Result ? candidate3Result.percent : 0;
        const combinedVotes = candidate1Votes + candidate2Votes + candidate3Votes;

        const candidatesToRemove = [candidate1.pk, candidate2.pk];
        if (candidate3) candidatesToRemove.push(candidate3.pk);

        const newResults = originalResults
            .filter(r => !candidatesToRemove.includes(r.candidate))
            .map(r => ({ ...r }));

        newResults.push({
            candidate: candidate1.pk,
            percent: combinedVotes,
            votes: (candidate1Result?.votes || 0) + (candidate2Result?.votes || 0) + (candidate3Result?.votes || 0)
        });

        newResults.sort((a, b) => b.percent - a.percent);
        const newWinner = newResults[0];
        const newMargin = newResults.length >= 2 ? newResults[0].percent - newResults[1].percent : newResults[0].percent;

        const wouldWin = newWinner.candidate === candidate1.pk;

        results[stateAbbr] = {
            wouldWin: wouldWin,
            electoralVotes: electoralVotes,
            combinedVoteShare: combinedVotes,
            originalCandidate1Votes: candidate1Votes,
            originalCandidate2Votes: candidate2Votes,
            originalCandidate3Votes: candidate3Votes,
            projectedMargin: newMargin,
            newWinner: newWinner.candidate,
            newResults: newResults
        };

        if (wouldWin) {
            totalElectoralVotes += electoralVotes;
        }
    });

    return {
        states: results,
        totalElectoralVotes: totalElectoralVotes,
        candidate1Index: candidateIndex1,
        candidate2Index: candidateIndex2,
        candidate3Index: candidateIndex3,
        candidate1: candidate1,
        candidate2: candidate2,
        candidate3: candidate3
    };
}
function calculateHeadToHeadResults(team1Index1, team1Index2, team2Index1, team2Index2) {
    console.log('Calculating head-to-head:', team1Index1, team1Index2, 'vs', team2Index1, team2Index2);

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    const team1Candidate1 = candidates[team1Index1];
    const team1Candidate2 = candidates[team1Index2];
    const team2Candidate1 = candidates[team2Index1];
    const team2Candidate2 = candidates[team2Index2];

    console.log('Team 1:', team1Candidate1?.fields.last_name, '+', team1Candidate2?.fields.last_name);
    console.log('Team 2:', team2Candidate1?.fields.last_name, '+', team2Candidate2?.fields.last_name);

    if (!team1Candidate1 || !team1Candidate2 || !team2Candidate1 || !team2Candidate2) {
        console.log('Missing candidates, returning empty results');
        return {};
    }

    const results = {};
    let team1ElectoralVotes = 0;
    let team2ElectoralVotes = 0;

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const stateAbbr = stateResult.abbr;
        const stateId = stateResult.state;
        const state = campaignTrail_temp.states_json.find(s => s.pk === stateId);
        const electoralVotes = state ? state.fields.electoral_votes : 0;

        const originalResults = [...stateResult.result];

        const team1Cand1Result = originalResults.find(r => r.candidate === team1Candidate1.pk);
        const team1Cand2Result = originalResults.find(r => r.candidate === team1Candidate2.pk);
        const team2Cand1Result = originalResults.find(r => r.candidate === team2Candidate1.pk);
        const team2Cand2Result = originalResults.find(r => r.candidate === team2Candidate2.pk);

        const team1Votes = (team1Cand1Result ? team1Cand1Result.percent : 0) + 
                          (team1Cand2Result ? team1Cand2Result.percent : 0);
        const team2Votes = (team2Cand1Result ? team2Cand1Result.percent : 0) + 
                          (team2Cand2Result ? team2Cand2Result.percent : 0);

        const team1Wins = team1Votes > team2Votes;
        const margin = Math.abs(team1Votes - team2Votes);

        results[stateAbbr] = {
            team1Wins: team1Wins,
            team2Wins: !team1Wins,
            electoralVotes: electoralVotes,
            team1VoteShare: team1Votes,
            team2VoteShare: team2Votes,
            margin: margin,
            winner: team1Wins ? 'team1' : 'team2'
        };

        if (team1Wins) {
            team1ElectoralVotes += electoralVotes;
        } else {
            team2ElectoralVotes += electoralVotes;
        }
    });

    return {
        states: results,
        team1ElectoralVotes: team1ElectoralVotes,
        team2ElectoralVotes: team2ElectoralVotes,
        team1Candidate1: team1Candidate1,
        team1Candidate2: team1Candidate2,
        team2Candidate1: team2Candidate1,
        team2Candidate2: team2Candidate2
    };
}

function calculateCoalitionResults(candidateIndex, targetVoteShare) {
    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (candidateIndex >= candidates.length) return {};

    const targetCandidate = candidates[candidateIndex];
    const results = {};
    let totalElectoralVotes = 0;
    const statesByMargin = [];

    const currentNationalVoteShare = campaignTrail_temp.final_overall_results
        .find(r => r.candidate === targetCandidate.pk)?.popular_votes || 0;

    const totalNationalVotes = campaignTrail_temp.final_overall_results
        .reduce((sum, r) => sum + r.popular_votes, 0);

    const currentNationalPercent = totalNationalVotes > 0 ? currentNationalVoteShare / totalNationalVotes : 0;
    const nationalSwing = targetVoteShare - currentNationalPercent;

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const stateAbbr = stateResult.abbr;
        const stateId = stateResult.state;
        const state = campaignTrail_temp.states_json.find(s => s.pk === stateId);
        const electoralVotes = state ? state.fields.electoral_votes : 0;

        const originalResults = [...stateResult.result];
        const targetCandidateResult = originalResults.find(r => r.candidate === targetCandidate.pk);
        const currentStateVoteShare = targetCandidateResult ? targetCandidateResult.percent : 0;

        let swingModifier = 1.0;

        if (originalResults.length >= 2) {
            const currentMargin = originalResults[0].percent - originalResults[1].percent;

            if (currentMargin < 0.05) swingModifier = 1.4;
            else if (currentMargin < 0.10) swingModifier = 1.2;
            else if (currentMargin < 0.20) swingModifier = 1.0;
            else swingModifier = 0.7; 
        }

        const stateSwing = nationalSwing * swingModifier;
        const newTargetVoteShare = Math.max(0, Math.min(1, currentStateVoteShare + stateSwing));

        const otherCandidatesTotal = originalResults
            .filter(r => r.candidate !== targetCandidate.pk)
            .reduce((sum, r) => sum + r.percent, 0);

        const remainingVoteShare = 1 - newTargetVoteShare;

        const newResults = originalResults.map(result => {
            if (result.candidate === targetCandidate.pk) {
                return {
                    ...result,
                    percent: newTargetVoteShare
                };
            } else {

                const originalProportion = otherCandidatesTotal > 0 ? result.percent / otherCandidatesTotal : 0;
                return {
                    ...result,
                    percent: remainingVoteShare * originalProportion
                };
            }
        });

        newResults.sort((a, b) => b.percent - a.percent);
        const newWinner = newResults[0];
        const newMargin = newResults.length >= 2 ? newResults[0].percent - newResults[1].percent : newResults[0].percent;

        const wouldWin = newWinner.candidate === targetCandidate.pk;

        results[stateAbbr] = {
            wouldWin: wouldWin,
            electoralVotes: electoralVotes,
            currentVoteShare: currentStateVoteShare,
            newVoteShare: newTargetVoteShare,
            projectedMargin: wouldWin ? newMargin : 0,
            newWinner: newWinner.candidate,
            newResults: newResults,
            swing: stateSwing
        };

        if (wouldWin) {
            totalElectoralVotes += electoralVotes;
        }

        statesByMargin.push({
            abbr: stateAbbr,
            margin: wouldWin ? newMargin : -newMargin,
            electoralVotes: electoralVotes,
            wouldWin: wouldWin
        });
    });

    const winningStates = statesByMargin
        .filter(s => s.wouldWin)
        .sort((a, b) => a.margin - b.margin);

    let runningEV = 0;
    let tippingPointState = null;
    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;

    for (const state of winningStates) {
        runningEV += state.electoralVotes;
        if (runningEV >= winningThreshold && !tippingPointState) {
            tippingPointState = state.abbr;
        }
    }

    return {
        states: results,
        totalElectoralVotes: totalElectoralVotes,
        tippingPointState: tippingPointState,
        candidateIndex: candidateIndex,
        targetVoteShare: targetVoteShare
    };
}

function getTippingPointState() {

    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (candidates.length < 2) return null;

    const mainCandidate = candidates[0];

    const statePartisanLean = [];

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500 && stateResult.result.length >= 2) {
            const state = campaignTrail_temp.states_json.find(s => s.pk === stateResult.state);
            if (!state) return;

            const mainCandidateResult = stateResult.result.find(r => r.candidate === mainCandidate.pk);
            const mainCandidatePercent = mainCandidateResult ? mainCandidateResult.percent : 0;

            const topTwo = stateResult.result.slice(0, 2);
            const twoPartyTotal = topTwo[0].percent + topTwo[1].percent;

            let partisanLean;
            if (twoPartyTotal > 0) {

                const mainCandidateTwoParty = mainCandidatePercent / twoPartyTotal;

                partisanLean = mainCandidateTwoParty;
            } else {
                partisanLean = mainCandidatePercent;
            }

            statePartisanLean.push({
                abbr: stateResult.abbr,
                electoralVotes: state.fields.electoral_votes,
                partisanLean: partisanLean
            });
        }
    });

    statePartisanLean.sort((a, b) => b.partisanLean - a.partisanLean);

    let runningEV = 0;
    for (const state of statePartisanLean) {
        runningEV += state.electoralVotes;
        if (runningEV >= winningThreshold) {
            return state.abbr;
        }
    }

    return null;
}
function createIssueWeightLegend(issueIndex) {
    if (!campaignTrail_temp.issues_json || issueIndex >= campaignTrail_temp.issues_json.length) {
        return null;
    }

    const issue = campaignTrail_temp.issues_json[issueIndex];
    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = issue.fields.name + ' Importance';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    let highestWeight = -1;
    let lowestWeight = 999;
    let highestState = '';
    let lowestState = '';

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const stateId = stateResult.state;
        const stateAbbr = stateResult.abbr;

        const stateIssueData = campaignTrail_temp.state_issue_score_json?.find(
            sis => sis.fields.state === stateId && sis.fields.issue === issue.pk
        );

        if (stateIssueData) {
            const weight = stateIssueData.fields.weight;

            if (weight > highestWeight) {
                highestWeight = weight;
                highestState = stateAbbr;
            }
            if (weight < lowestWeight) {
                lowestWeight = weight;
                lowestState = stateAbbr;
            }
        }
    });

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';

    if (highestState && lowestState) {
        statsDiv.textContent = `Highest priority: ${highestState} (${highestWeight.toFixed(2)}) | Lowest: ${lowestState} (${lowestWeight.toFixed(2)})`;
    } else {
        statsDiv.textContent = 'No weight data available';
    }
    container.appendChild(statsDiv);

    const weightRange = getIssueWeightRange(issueIndex);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    if (weightRange && weightRange.min !== weightRange.max && (weightRange.max - weightRange.min) > 0.15) {

        const rangeSize = (weightRange.max - weightRange.min) / 5;

        for (let i = 4; i >= 0; i--) {
            const rangeMin = weightRange.min + (i * rangeSize);
            const rangeMax = i === 4 ? weightRange.max : weightRange.min + ((i + 1) * rangeSize);
            const midpoint = (rangeMin + rangeMax) / 2;

            const row = table.insertRow();

            const colorCell = row.insertCell();
            colorCell.style.width = '16px';
            colorCell.style.height = '12px';
            colorCell.style.backgroundColor = getIssueWeightColor(midpoint, issueIndex);
            colorCell.style.border = '1px solid #ddd';

            const labelCell = row.insertCell();
            if (i === 4) {
                labelCell.textContent = `${rangeMin.toFixed(2)}+ (Highest)`;
            } else if (i === 0) {
                labelCell.textContent = `${rangeMin.toFixed(2)}-${rangeMax.toFixed(2)} (Lowest)`;
            } else {
                labelCell.textContent = `${rangeMin.toFixed(2)}-${rangeMax.toFixed(2)}`;
            }
            labelCell.style.paddingLeft = '6px';
            labelCell.style.fontSize = '10px';
        }
    } else {

        const weightRanges = [
            { color: "#0000CD", label: "0.85+ (Critical)" },
            { color: "#1E90FF", label: "0.70-0.85 (Very High)" },
            { color: "#4682B4", label: "0.55-0.70 (High)" },
            { color: "#87CEEB", label: "0.40-0.55 (Moderate)" },
            { color: "#B0C4DE", label: "0.25-0.40 (Low)" },
            { color: "#E6E6FA", label: "0.10-0.25 (Very Low)" },
            { color: "#F8F8FF", label: "<0.10 (Minimal)" }
        ];

        weightRanges.forEach(({color, label}) => {
            const row = table.insertRow();

            const colorCell = row.insertCell();
            colorCell.style.width = '16px';
            colorCell.style.height = '12px';
            colorCell.style.backgroundColor = color;
            colorCell.style.border = '1px solid #ddd';

            const labelCell = row.insertCell();
            labelCell.textContent = label;
            labelCell.style.paddingLeft = '6px';
            labelCell.style.fontSize = '10px';
        });
    }

    container.appendChild(table);
    return container;
}
function createCandidateCombinerLegend() {
    if (!combinerResults || !combinerResults.states) return null;

    const container = document.createElement('div');

    const title = document.createElement('div');
let titleText = `${combinerResults.candidate1.fields.last_name} + ${combinerResults.candidate2.fields.last_name}`;
if (combinerResults.candidate3) {
    titleText += ` + ${combinerResults.candidate3.fields.last_name}`;
}
title.textContent = titleText;
title.style.fontWeight = 'bold';
title.style.marginBottom = '5px';
title.style.textAlign = 'center';
container.appendChild(title);

    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;
    const totalEV = combinerResults.totalElectoralVotes;
    const isWinning = totalEV >= winningThreshold;

    const originalEV1 = campaignTrail_temp.final_overall_results.find(r => r.candidate === combinerResults.candidate1.pk)?.electoral_votes || 0;
const originalEV2 = campaignTrail_temp.final_overall_results.find(r => r.candidate === combinerResults.candidate2.pk)?.electoral_votes || 0;
const originalEV3 = combinerResults.candidate3 ? 
    (campaignTrail_temp.final_overall_results.find(r => r.candidate === combinerResults.candidate3.pk)?.electoral_votes || 0) : 0;
const originalCombined = originalEV1 + originalEV2 + originalEV3;

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = isWinning ? '#006400' : '#8B0000';
    statsDiv.style.fontWeight = 'bold';

    let statsText = `Combined EVs: ${totalEV}/${winningThreshold}`;
    if (originalCombined !== totalEV) {
        const change = totalEV - originalCombined;
        statsText += ` (${change > 0 ? '+' : ''}${change} vs separate)`;
    }

    statsDiv.textContent = statsText;
    container.appendChild(statsDiv);

    let totalCombinedVotes = 0;
let totalOriginal1 = 0;
let totalOriginal2 = 0;
let totalOriginal3 = 0;
let statesAnalyzed = 0;

    for (const stateAbbr in combinerResults.states) {
        const stateData = combinerResults.states[stateAbbr];
        totalCombinedVotes += stateData.combinedVoteShare;
totalOriginal1 += stateData.originalCandidate1Votes;
totalOriginal2 += stateData.originalCandidate2Votes;
totalOriginal3 += stateData.originalCandidate3Votes || 0;
statesAnalyzed++;
    }

    if (statesAnalyzed > 0) {
        const avgCombined = (totalCombinedVotes / statesAnalyzed * 100).toFixed(1);
const avgOriginal1 = (totalOriginal1 / statesAnalyzed * 100).toFixed(1);
const avgOriginal2 = (totalOriginal2 / statesAnalyzed * 100).toFixed(1);
const avgOriginal3 = (totalOriginal3 / statesAnalyzed * 100).toFixed(1);

const voteDiv = document.createElement('div');
voteDiv.style.fontSize = '8px';
voteDiv.style.marginBottom = '5px';
voteDiv.style.textAlign = 'center';
voteDiv.style.color = '#555';

let voteText = `Avg vote share: ${avgCombined}% (${avgOriginal1}% + ${avgOriginal2}%`;
if (combinerResults.candidate3) {
    voteText += ` + ${avgOriginal3}%`;
}
voteText += ')';
voteDiv.textContent = voteText;
container.appendChild(voteDiv);
    }

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const legendItems = [
        { color: blendMarginColor(combinerResults.candidate1.fields.color_hex, 0.20), label: ">15% margin (Safe)" },
        { color: blendMarginColor(combinerResults.candidate1.fields.color_hex, 0.12), label: "10-15% (Solid)" },
        { color: blendMarginColor(combinerResults.candidate1.fields.color_hex, 0.07), label: "5-10% (Likely)" },
        { color: blendMarginColor(combinerResults.candidate1.fields.color_hex, 0.03), label: "1-5% (Lean)" },
        { color: blendMarginColor(combinerResults.candidate1.fields.color_hex, 0.005), label: "<1% (Tossup)" },
        { color: "#E0E0E0", label: "Does not win" }
    ];

    legendItems.forEach(({color, label}) => {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';
        colorCell.style.backgroundColor = color;
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();
        labelCell.textContent = label;
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '10px';
    });

    container.appendChild(table);

    const flippedStates = [];

    for (const stateAbbr in combinerResults.states) {
        const stateData = combinerResults.states[stateAbbr];

        const originalStateResult = campaignTrail_temp.final_state_results.find(sr => sr.abbr === stateAbbr);
        if (originalStateResult && originalStateResult.result.length > 0) {
            const originalWinner = originalStateResult.result[0].candidate;
            const newWinner = stateData.newWinner;

            if (originalWinner !== newWinner && newWinner === combinerResults.candidate1.pk) {
                flippedStates.push({
                    abbr: stateAbbr,
                    electoralVotes: stateData.electoralVotes,
                    margin: stateData.projectedMargin
                });
            }
        }
    }

    if (flippedStates.length > 0) {

        flippedStates.sort((a, b) => a.margin - b.margin);

        const flippedDiv = document.createElement('div');
        flippedDiv.style.marginTop = '8px';
        flippedDiv.style.padding = '4px';
        flippedDiv.style.backgroundColor = '#f9f9f9';
        flippedDiv.style.border = '1px solid #ddd';
        flippedDiv.style.borderRadius = '3px';

        const flippedHeader = document.createElement('div');
        flippedHeader.style.fontWeight = 'bold';
        flippedHeader.style.fontSize = '10px';
        flippedHeader.style.marginBottom = '3px';
        flippedHeader.style.textAlign = 'center';
        flippedHeader.textContent = `States Flipped (${flippedStates.length})`;
        flippedDiv.appendChild(flippedHeader);

        const flippedList = document.createElement('div');
        flippedList.style.fontSize = '8px';
        flippedList.style.textAlign = 'center';
        flippedList.style.lineHeight = '1.2';

        const stateTexts = flippedStates.map(state => 
            `${state.abbr} (${state.electoralVotes} EVs, +${(state.margin * 100).toFixed(1)}%)`
        );

        if (stateTexts.length > 3) {
            const lines = [];
            for (let i = 0; i < stateTexts.length; i += 3) {
                lines.push(stateTexts.slice(i, i + 3).join(', '));
            }
            flippedList.textContent = lines.join('\n');
            flippedList.style.whiteSpace = 'pre-line';
        } else {
            flippedList.textContent = stateTexts.join(', ');
        }

        flippedDiv.appendChild(flippedList);
        container.appendChild(flippedDiv);
    } else {
        const noFlipsDiv = document.createElement('div');
        noFlipsDiv.style.marginTop = '8px';
        noFlipsDiv.style.fontSize = '8px';
        noFlipsDiv.style.textAlign = 'center';
        noFlipsDiv.style.color = '#666';
        noFlipsDiv.style.fontStyle = 'italic';
        noFlipsDiv.textContent = 'No states flipped by combination';
        container.appendChild(noFlipsDiv);
    }

    return container;
}
function createHeadToHeadLegend() {
    if (!headToHeadResults || !headToHeadResults.states) return null;

    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = 'Head-to-Head Results';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    const teamsDiv = document.createElement('div');
    teamsDiv.style.fontSize = '9px';
    teamsDiv.style.marginBottom = '8px';
    teamsDiv.style.textAlign = 'center';

    const team1Text = document.createElement('div');
    team1Text.innerHTML = `<span style="display:inline-block;width:12px;height:12px;background:${headToHeadResults.team1Candidate1.fields.color_hex};border:1px solid #999;margin-right:4px;"></span>Team 1: ${headToHeadResults.team1Candidate1.fields.last_name} + ${headToHeadResults.team1Candidate2.fields.last_name}`;
    team1Text.style.marginBottom = '2px';
    teamsDiv.appendChild(team1Text);

    const team2Text = document.createElement('div');
    team2Text.innerHTML = `<span style="display:inline-block;width:12px;height:12px;background:${headToHeadResults.team2Candidate1.fields.color_hex};border:1px solid #999;margin-right:4px;"></span>Team 2: ${headToHeadResults.team2Candidate1.fields.last_name} + ${headToHeadResults.team2Candidate2.fields.last_name}`;
    teamsDiv.appendChild(team2Text);

    container.appendChild(teamsDiv);

    const winningThreshold = campaignTrail_temp.election_json?.[0]?.fields?.winning_electoral_vote_number || 270;
    const team1EVs = headToHeadResults.team1ElectoralVotes;
    const team2EVs = headToHeadResults.team2ElectoralVotes;
    const team1Wins = team1EVs >= winningThreshold;
    const team2Wins = team2EVs >= winningThreshold;

    const resultsDiv = document.createElement('div');
    resultsDiv.style.fontSize = '10px';
    resultsDiv.style.marginBottom = '8px';
    resultsDiv.style.textAlign = 'center';
    resultsDiv.style.fontWeight = 'bold';

    if (team1Wins) {
        resultsDiv.style.color = '#006400';
        resultsDiv.textContent = `Team 1 Wins! ${team1EVs}-${team2EVs}`;
    } else if (team2Wins) {
        resultsDiv.style.color = '#8B0000';
        resultsDiv.textContent = `Team 2 Wins! ${team2EVs}-${team1EVs}`;
    } else {
        resultsDiv.style.color = '#666';
        resultsDiv.textContent = `No Majority: ${team1EVs}-${team2EVs}`;
    }

    container.appendChild(resultsDiv);

    let team1PopularVotes = 0;
    let team2PopularVotes = 0;
    let totalPopularVotes = 0;

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        if (stateResult.result_time <= 500) {
            const team1Cand1Result = stateResult.result.find(r => r.candidate === headToHeadResults.team1Candidate1.pk);
            const team1Cand2Result = stateResult.result.find(r => r.candidate === headToHeadResults.team1Candidate2.pk);
            const team2Cand1Result = stateResult.result.find(r => r.candidate === headToHeadResults.team2Candidate1.pk);
            const team2Cand2Result = stateResult.result.find(r => r.candidate === headToHeadResults.team2Candidate2.pk);

            const team1StateVotes = (team1Cand1Result ? team1Cand1Result.votes : 0) + 
                                   (team1Cand2Result ? team1Cand2Result.votes : 0);
            const team2StateVotes = (team2Cand1Result ? team2Cand1Result.votes : 0) + 
                                   (team2Cand2Result ? team2Cand2Result.votes : 0);

            team1PopularVotes += team1StateVotes;
            team2PopularVotes += team2StateVotes;

            stateResult.result.forEach(result => {
                totalPopularVotes += result.votes || 0;
            });
        }
    });

    const team1Percentage = totalPopularVotes > 0 ? (team1PopularVotes / totalPopularVotes * 100).toFixed(1) : '0.0';
    const team2Percentage = totalPopularVotes > 0 ? (team2PopularVotes / totalPopularVotes * 100).toFixed(1) : '0.0';

    const voteDiv = document.createElement('div');
    voteDiv.style.fontSize = '8px';
    voteDiv.style.marginBottom = '8px';
    voteDiv.style.textAlign = 'center';
    voteDiv.style.color = '#555';
    voteDiv.innerHTML = `<div style="margin-bottom: 2px;"><strong>Popular Vote:</strong></div>` +
                       `<div>${headToHeadResults.team1Candidate1.fields.last_name}+${headToHeadResults.team1Candidate2.fields.last_name}: ${team1PopularVotes.toLocaleString()} (${team1Percentage}%)</div>` +
                       `<div>${headToHeadResults.team2Candidate1.fields.last_name}+${headToHeadResults.team2Candidate2.fields.last_name}: ${team2PopularVotes.toLocaleString()} (${team2Percentage}%)</div>`;
    container.appendChild(voteDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const team1LegendItems = [
        { color: blendMarginColor(headToHeadResults.team1Candidate1.fields.color_hex, 0.20), label: `${headToHeadResults.team1Candidate1.fields.last_name}+${headToHeadResults.team1Candidate2.fields.last_name} >15%` },
        { color: blendMarginColor(headToHeadResults.team1Candidate1.fields.color_hex, 0.12), label: `${headToHeadResults.team1Candidate1.fields.last_name}+${headToHeadResults.team1Candidate2.fields.last_name} 10-15%` },
        { color: blendMarginColor(headToHeadResults.team1Candidate1.fields.color_hex, 0.07), label: `${headToHeadResults.team1Candidate1.fields.last_name}+${headToHeadResults.team1Candidate2.fields.last_name} 5-10%` },
        { color: blendMarginColor(headToHeadResults.team1Candidate1.fields.color_hex, 0.03), label: `${headToHeadResults.team1Candidate1.fields.last_name}+${headToHeadResults.team1Candidate2.fields.last_name} 1-5%` },
        { color: blendMarginColor(headToHeadResults.team1Candidate1.fields.color_hex, 0.005), label: `${headToHeadResults.team1Candidate1.fields.last_name}+${headToHeadResults.team1Candidate2.fields.last_name} <1%` }
    ];

    const team2LegendItems = [
        { color: blendMarginColor(headToHeadResults.team2Candidate1.fields.color_hex, 0.005), label: `${headToHeadResults.team2Candidate1.fields.last_name}+${headToHeadResults.team2Candidate2.fields.last_name} <1%` },
        { color: blendMarginColor(headToHeadResults.team2Candidate1.fields.color_hex, 0.03), label: `${headToHeadResults.team2Candidate1.fields.last_name}+${headToHeadResults.team2Candidate2.fields.last_name} 1-5%` },
        { color: blendMarginColor(headToHeadResults.team2Candidate1.fields.color_hex, 0.07), label: `${headToHeadResults.team2Candidate1.fields.last_name}+${headToHeadResults.team2Candidate2.fields.last_name} 5-10%` },
        { color: blendMarginColor(headToHeadResults.team2Candidate1.fields.color_hex, 0.12), label: `${headToHeadResults.team2Candidate1.fields.last_name}+${headToHeadResults.team2Candidate2.fields.last_name} 10-15%` },
        { color: blendMarginColor(headToHeadResults.team2Candidate1.fields.color_hex, 0.20), label: `${headToHeadResults.team2Candidate1.fields.last_name}+${headToHeadResults.team2Candidate2.fields.last_name} >15%` }
    ];

    [...team1LegendItems, ...team2LegendItems].forEach(({color, label}) => {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';
        colorCell.style.backgroundColor = color;
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();
        labelCell.textContent = label;
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '9px';
        labelCell.style.lineHeight = '1.1';
    });

    container.appendChild(table);

    return container;
}
function createCandidateIssueAlignmentLegend(issueIndex, candidateIndex) {
    if (!campaignTrail_temp.issues_json || (issueIndex >= campaignTrail_temp.issues_json.length && !showAverageIssueStance)) {
        return null;
    }

    const isAverage = showAverageIssueStance;
    const issue = isAverage ? { fields: { name: "Average of All Issues" } } : campaignTrail_temp.issues_json[issueIndex];

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    if (candidateIndex >= candidates.length) return null;
    const candidate = candidates[candidateIndex];

    let candidateScore, candidateStanceNumber;

    if (isAverage) {

        let totalScore = 0;
        let issueCount = 0;

        campaignTrail_temp.issues_json.forEach(issue => {
            const candidateIssueData = campaignTrail_temp.candidate_issue_score_json?.find(
                cis => cis.fields.candidate === candidate.pk && cis.fields.issue === issue.pk
            );
            if (candidateIssueData) {
                totalScore += candidateIssueData.fields.issue_score;
                issueCount++;
            }
        });

        candidateScore = issueCount > 0 ? totalScore / issueCount : 0;
        candidateStanceNumber = getStanceNumber(candidateScore);
    } else {

        const candidateIssueData = campaignTrail_temp.candidate_issue_score_json?.find(
            cis => cis.fields.candidate === candidate.pk && cis.fields.issue === issue.pk
        );

        if (!candidateIssueData) return null;
        candidateScore = candidateIssueData.fields.issue_score;
        candidateStanceNumber = getStanceNumber(candidateScore);
    }

    let bestAlignment = 2; 
    let worstAlignment = 0; 
    let bestState = '';
    let worstState = '';

    campaignTrail_temp.final_state_results.forEach(stateResult => {
        const stateId = stateResult.state;
        const stateAbbr = stateResult.abbr;

        let alignment;

        if (isAverage) {
            const alignmentData = styleCache.candidate_issue_alignment[stateAbbr]?.average?.[candidateIndex];
            alignment = alignmentData?.alignment || 999;
        } else {
            const stateIssueData = campaignTrail_temp.state_issue_score_json?.find(
                sis => sis.fields.state === stateId && sis.fields.issue === issue.pk
            );

            if (stateIssueData) {
                const stateScore = stateIssueData.fields.state_issue_score;
                alignment = Math.abs(stateScore - candidateScore);
            } else {
                alignment = 999;
            }
        }

        if (alignment < 999) {
            if (alignment < bestAlignment) {
                bestAlignment = alignment;
                bestState = stateAbbr;
            }
            if (alignment > worstAlignment) {
                worstAlignment = alignment;
                worstState = stateAbbr;
            }
        }
    });

    const container = document.createElement('div');

    const title = document.createElement('div');
    title.textContent = candidate.fields.last_name + ' - ' + issue.fields.name;
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    const candidateStanceDiv = document.createElement('div');
    candidateStanceDiv.style.fontSize = '9px';
    candidateStanceDiv.style.marginBottom = '3px';
    candidateStanceDiv.style.textAlign = 'center';
    candidateStanceDiv.style.color = '#333';
    candidateStanceDiv.style.fontWeight = 'bold';

    let stanceText;
    if (isAverage) {

        const stanceLabels = ["Very Conservative", "Conservative", "Somewhat Conservative", "Moderate", "Somewhat Liberal", "Liberal", "Very Liberal"];
        stanceText = `${candidateStanceNumber}: ${stanceLabels[candidateStanceNumber - 1]}`;
    } else {

        const stanceField = `stance_${candidateStanceNumber}`;
        stanceText = issue.fields[stanceField] || `Stance ${candidateStanceNumber}`;
    }

    candidateStanceDiv.textContent = `Candidate stance: ${stanceText} (${candidateScore.toFixed(2)})`;
    container.appendChild(candidateStanceDiv);

    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '9px';
    statsDiv.style.marginBottom = '5px';
    statsDiv.style.textAlign = 'center';
    statsDiv.style.color = '#555';
    statsDiv.textContent = `Best: ${bestState} (${bestAlignment.toFixed(2)}) | Worst: ${worstState} (${worstAlignment.toFixed(2)})`;
    container.appendChild(statsDiv);

    const noteDiv = document.createElement('div');
    noteDiv.style.fontSize = '8px';
    noteDiv.style.marginBottom = '5px';
    noteDiv.style.color = '#777';
    noteDiv.style.textAlign = 'center';
    noteDiv.textContent = '';
    container.appendChild(noteDiv);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';

    const alignmentRanges = [
        { color: "#006400", label: "Perfect Sync (0-0.2)" },
        { color: "#228B22", label: "Well Aligned (0.2-0.4)" },
        { color: "#32CD32", label: "Generally Aligned (0.4-0.6)" },
        { color: "#FFD700", label: "Somewhat Off (0.6-0.8)" },
        { color: "#FF8C00", label: "Misaligned (0.8-1.0)" },
        { color: "#FF4500", label: "Very Misaligned (1.0-1.2)" },
        { color: "#8B0000", label: "Completely Opposed (1.2+)" }
    ];

    alignmentRanges.forEach(({color, label}) => {
        const row = table.insertRow();

        const colorCell = row.insertCell();
        colorCell.style.width = '16px';
        colorCell.style.height = '12px';
        colorCell.style.backgroundColor = color;
        colorCell.style.border = '1px solid #ddd';

        const labelCell = row.insertCell();
        labelCell.textContent = label;
        labelCell.style.paddingLeft = '6px';
        labelCell.style.fontSize = '10px';
    });

    container.appendChild(table);
    return container;
}
function createComparisonAlignmentLegend(issueIndex) {
    const container = document.createElement('div');

    if (!campaignTrail_temp.issues_json || (issueIndex >= campaignTrail_temp.issues_json.length && !showAverageIssueStance)) {
        return null;
    }

    const isAverage = showAverageIssueStance;
    const issue = isAverage ? { fields: { name: "Average of All Issues" } } : campaignTrail_temp.issues_json[issueIndex];

    const title = document.createElement('div');
    title.textContent = 'Alignment Comparison - ' + issue.fields.name;
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '5px';
    title.style.textAlign = 'center';
    container.appendChild(title);

    candidates = [];
    campaignTrail_temp.final_state_results[0].result.forEach(result => {
        const candidate = campaignTrail_temp.candidate_json.find(c => c.pk === result.candidate);
        if (candidate) candidates.push(candidate);
    });

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';
    table.style.marginBottom = '8px';

    const headerRow = table.insertRow();
    headerRow.style.backgroundColor = '#f0f0f0';

    const headerCell = headerRow.insertCell();
    headerCell.textContent = 'Candidate';
    headerCell.style.fontWeight = 'bold';
    headerCell.style.fontSize = '9px';
    headerCell.style.padding = '3px';

    const bestCell = headerRow.insertCell();
    bestCell.textContent = 'Best Match';
    bestCell.style.fontWeight = 'bold';
    bestCell.style.fontSize = '9px';
    bestCell.style.padding = '3px';
    bestCell.style.textAlign = 'center';

    selectedComparisonCandidates.forEach(candIdx => {
        if (candIdx >= candidates.length) return;

        const candidate = candidates[candIdx];
        const row = table.insertRow();

        let candidateScore, candidateStanceNumber;

        if (isAverage) {

            let totalScore = 0;
            let issueCount = 0;

            campaignTrail_temp.issues_json.forEach(issue => {
                const candidateIssueData = campaignTrail_temp.candidate_issue_score_json?.find(
                    cis => cis.fields.candidate === candidate.pk && cis.fields.issue === issue.pk
                );
                if (candidateIssueData) {
                    totalScore += candidateIssueData.fields.issue_score;
                    issueCount++;
                }
            });

            candidateScore = issueCount > 0 ? totalScore / issueCount : 0;
            candidateStanceNumber = getStanceNumber(candidateScore);
        } else {

            const candidateIssueData = campaignTrail_temp.candidate_issue_score_json?.find(
                cis => cis.fields.candidate === candidate.pk && cis.fields.issue === issue.pk
            );
            candidateScore = candidateIssueData ? candidateIssueData.fields.issue_score : 0;
            candidateStanceNumber = getStanceNumber(candidateScore);
        }

        const nameCell = row.insertCell();
        nameCell.style.fontSize = '9px';
        nameCell.style.padding = '3px';

        const colorSpan = document.createElement('span');
        colorSpan.style.display = 'inline-block';
        colorSpan.style.width = '10px';
        colorSpan.style.height = '10px';
        colorSpan.style.backgroundColor = candidate.fields.color_hex;
        colorSpan.style.marginRight = '4px';
        colorSpan.style.border = '1px solid #999';

        nameCell.appendChild(colorSpan);
        nameCell.appendChild(document.createTextNode(`${candidate.fields.last_name} (${candidateScore.toFixed(2)})`));

        let bestAlignment = 999;
        let bestState = '';

        campaignTrail_temp.final_state_results.forEach(stateResult => {
            const stateAbbr = stateResult.abbr;
            let alignment;

            if (isAverage) {
                const alignmentData = styleCache.candidate_issue_alignment[stateAbbr]?.average?.[candIdx];
                alignment = alignmentData?.alignment || 999;
            } else {
                const alignmentData = styleCache.candidate_issue_alignment[stateAbbr]?.[issueIndex]?.[candIdx];
                alignment = alignmentData?.alignment || 999;
            }

            if (alignment < bestAlignment) {
                bestAlignment = alignment;
                bestState = stateAbbr;
            }
        });

        const bestStateCell = row.insertCell();
        bestStateCell.textContent = bestState ? `${bestState} (${bestAlignment.toFixed(2)})` : 'N/A';
        bestStateCell.style.fontSize = '9px';
        bestStateCell.style.padding = '3px';
        bestStateCell.style.textAlign = 'center';
    });

    container.appendChild(table);

    const legendDiv = document.createElement('div');
    legendDiv.style.fontSize = '9px';
    legendDiv.style.marginTop = '5px';

    const legendTitle = document.createElement('div');
    legendTitle.textContent = 'Map shows best-aligned candidate per state';
    legendTitle.style.fontWeight = 'bold';
    legendTitle.style.marginBottom = '3px';
    legendTitle.style.textAlign = 'center';
    legendDiv.appendChild(legendTitle);

    container.appendChild(legendDiv);

    return container;
}

function updateLegend() {

    $('#map_legend').remove();

    if (currentMode === VISUALIZATION_MODES.SOLID) return;

    const legend = document.createElement('div');
    legend.id = 'map_legend';
    legend.style.position = 'absolute';
    legend.style.background = 'rgba(255, 255, 255, 0.92)';
    legend.style.border = '1px solid #aaa';
    legend.style.padding = '8px';
    legend.style.borderRadius = '4px';
    legend.style.boxShadow = '0 1px 4px rgba(0,0,0,0.2)';
    legend.style.zIndex = '1000';
    legend.style.fontSize = '11px';

    if (currentMode === VISUALIZATION_MODES.CANDIDATE_COMBINER && headToHeadMode) {
        legend.style.width = '220px';
    } else {
        legend.style.width = '180px';
    }
    legend.style.width = '180px';

    const controlsBox = document.getElementById('map_controls');
    const container = document.querySelector('.container');

    if (legendMoved && legendPosition) {
        legend.style.left = legendPosition.left + 'px';
        legend.style.top = legendPosition.top + 'px';
    } else if (controlsBox && container) {
        const controlsRect = controlsBox.getBoundingClientRect();
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;

        legend.style.left = controlsRect.left + 'px';
        legend.style.top = (controlsRect.bottom + scrollTop + 15) + 'px';

        if (controlsRect.bottom + 15 + 400 > window.innerHeight) {
            legend.style.top = Math.max(20, controlsRect.top + scrollTop - 400) + 'px';
        }
    } else if (container) {
        const containerRect = container.getBoundingClientRect();
        const mapContainer = document.getElementById('map_container');
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;

        if (mapContainer) {
            const mapRect = mapContainer.getBoundingClientRect();
            legend.style.left = Math.max(20, containerRect.left - 200) + 'px';
            legend.style.top = (mapRect.top + scrollTop + 150) + 'px';
        } else {
            legend.style.left = Math.max(20, containerRect.left - 200) + 'px';
            legend.style.top = Math.max(350, containerRect.top + scrollTop + 350) + 'px';
        }
    } else {
        legend.style.top = '350px';
        legend.style.left = '20px';
    }

    const legendHandle = document.createElement('div');
    legendHandle.style.height = '20px';
    legendHandle.style.marginBottom = '5px';
    legendHandle.style.display = 'flex';
    legendHandle.style.alignItems = 'center';
    legendHandle.style.justifyContent = 'center';
    legendHandle.style.background = 'linear-gradient(135deg, #f0f0f0 0%, #e0e0e0 100%)';
    legendHandle.style.borderBottom = '1px solid #ccc';
    legendHandle.style.cursor = 'move';
    legendHandle.style.marginLeft = '-8px';
    legendHandle.style.marginRight = '-8px';
    legendHandle.style.marginTop = '-8px';
    legendHandle.style.borderRadius = '4px 4px 0 0';

    const dragIndicator = document.createElement('span');
    dragIndicator.textContent = '⋮⋮';
    dragIndicator.style.color = '#999';
    dragIndicator.style.fontSize = '12px';
    legendHandle.style.letterSpacing = '2px';
    legendHandle.appendChild(dragIndicator);

    legend.appendChild(legendHandle);

    if (currentMode === VISUALIZATION_MODES.MARGINS) {
        legend.appendChild(createMarginLegend());
    } else if (currentMode === VISUALIZATION_MODES.CANDIDATE_STRENGTH) {
        if (candidatePerformanceMode === 'relative') {
            const relativePerformanceLegend = createRelativePerformanceLegend(selectedCandidateIndex);
            if (relativePerformanceLegend) legend.appendChild(relativePerformanceLegend);
        } else {
            const performanceLegend = createPerformanceLegend(selectedCandidateIndex);
            if (performanceLegend) legend.appendChild(performanceLegend);
        }
    } else if (currentMode === VISUALIZATION_MODES.COMPETITIVENESS) {
        legend.appendChild(createCompetitivenessLegend());
    } else if (currentMode === VISUALIZATION_MODES.TURNOUT_CHANGE) {
        legend.appendChild(createTurnoutChangeLegend());
    } else if (currentMode === VISUALIZATION_MODES.VOTE_SHARE) {
        legend.appendChild(createVoteShareLegend());
    } else if (currentMode === VISUALIZATION_MODES.ISSUE_STANCE) {
        const issueStanceLegend = createIssueStanceLegend(selectedIssueIndex);
        if (issueStanceLegend) legend.appendChild(issueStanceLegend);
    } else if (currentMode === VISUALIZATION_MODES.ISSUE_WEIGHT) {
        const issueWeightLegend = createIssueWeightLegend(selectedIssueIndex);
        if (issueWeightLegend) legend.appendChild(issueWeightLegend);
    } else if (currentMode === VISUALIZATION_MODES.CANDIDATE_ISSUE_ALIGNMENT) {
        if (alignmentComparisonMode === 'comparison') {
            const comparisonLegend = createComparisonAlignmentLegend(selectedIssueIndex);
            if (comparisonLegend) legend.appendChild(comparisonLegend);
        } else {
            const alignmentLegend = createCandidateIssueAlignmentLegend(selectedIssueIndex, selectedAlignmentCandidateIndex);
            if (alignmentLegend) legend.appendChild(alignmentLegend);
        }
    } else if (currentMode === VISUALIZATION_MODES.COALITION_BUILDER) {
        const coalitionLegend = createCoalitionBuilderLegend();
        if (coalitionLegend) legend.appendChild(coalitionLegend);
    } else if (currentMode === VISUALIZATION_MODES.CANDIDATE_COMBINER) {
        if (headToHeadMode) {
            const headToHeadLegend = createHeadToHeadLegend();
            if (headToHeadLegend) legend.appendChild(headToHeadLegend);
        } else {
            const combinerLegend = createCandidateCombinerLegend();
            if (combinerLegend) legend.appendChild(combinerLegend);
        }
    } else if (currentMode === VISUALIZATION_MODES.TIPPING_POINT) {
        legend.appendChild(createTippingPointLegend());
    }

    document.body.appendChild(legend);
    makeDraggable(legend, legendHandle);
}

    function isInElectionMapView() {
        return document.getElementById('map_container') && 
               document.getElementById('final_election_map_button') &&
               document.getElementById('final_election_map_button').disabled === true;
    }

    function initVisualization() {
        if (!isInElectionMapView()) return;

        if (isInitialized) return;
        isInitialized = true;

        prepareStyles();

        updateControls();

        currentMode = VISUALIZATION_MODES.SOLID;
        updateMapStyles();
    }

    function hookMapButton() {
        const mapButton = document.getElementById('final_election_map_button');
        if (mapButton && !mapButton._marginHooked) {
            const originalOnClick = mapButton.onclick;

            mapButton.onclick = function(e) {
                if (originalOnClick) {
                    originalOnClick.call(this, e);
                }

                isInitialized = false;
                setTimeout(initVisualization, 200);
            };

            mapButton._marginHooked = true;
        }
    }

    function initialize() {
        hookMapButton();

        if (isInElectionMapView()) {
            initVisualization();
        }
    }

    const observer = new MutationObserver(() => {
        hookMapButton();

        if (isInElectionMapView() && !isInitialized) {
            initVisualization();
        }
    });

    observer.observe(document.body, { 
        childList: true, 
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled'],
        characterData: false
    });

    initialize();
})();