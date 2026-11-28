"""
Crop-specific nutrient deficiency recommendations.

Each crop maps every predicted class to a dict with keys:
    region          – which part of the leaf / plant is affected
    description     – visual symptoms and physiological explanation
    action          – corrective fertiliser / treatment recommendation
    severity_note   – extra context (mobility, urgency, etc.)
"""

RECOMMENDATIONS = {
    # ================================================================
    #  ASH GOURD
    # ================================================================
    "ashgourd": {
        "Healthy": {
            "region": "Entire leaf",
            "description": "No visible nutrient deficiency symptoms.",
            "action": "Continue current fertilisation schedule. Monitor regularly.",
            "severity_note": "No corrective action required.",
        },
        "Nitrogen": {
            "region": "Older / lower leaves first",
            "description": (
                "General yellowing (chlorosis) starting from older leaves. "
                "Stunted vine growth and reduced leaf size."
            ),
            "action": (
                "Apply urea (46-0-0) at 5-10 g/plant or foliar spray of 2 % "
                "urea solution for rapid relief. Split application recommended."
            ),
            "severity_note": (
                "Nitrogen is mobile — symptoms always appear on oldest leaves first."
            ),
        },
        "Potassium": {
            "region": "Leaf margins and tips",
            "description": (
                "Brown scorching and curling of leaf tips; interveinal chlorosis "
                "on older leaves."
            ),
            "action": (
                "Apply potassium sulfate (K₂SO₄) or muriate of potash (KCl). "
                "Soil application at 10-15 g/plant."
            ),
            "severity_note": (
                "Potassium is critical for fruit development and disease resistance."
            ),
        },
        "Nitrogen_Potassium": {
            "region": "Widespread — older leaves and margins",
            "description": (
                "Combined N + K deficiency: yellowing plus marginal scorch. "
                "Severely impacts yield."
            ),
            "action": (
                "Apply balanced NPK fertiliser (19-19-19). Supplement with "
                "urea and potash in split doses."
            ),
            "severity_note": "Combined deficiency requires urgent balanced fertilisation.",
        },
        "Potassium_Magnesium": {
            "region": "Interveinal areas and leaf margins",
            "description": (
                "K + Mg deficiency: interveinal chlorosis with marginal necrosis."
            ),
            "action": (
                "Apply K-Mag (langbeinite) or MOP + 1 % MgSO₄ foliar spray."
            ),
            "severity_note": (
                "Mg is central to chlorophyll — expect photosynthesis reduction."
            ),
        },
        "Powdery_Mildew": {
            "region": "Upper leaf surface",
            "description": (
                "Fungal disease: white powdery patches on leaves. NOT a nutrient "
                "deficiency."
            ),
            "action": (
                "Apply sulfur-based fungicide or potassium bicarbonate spray. "
                "Improve air circulation; remove badly affected leaves."
            ),
            "severity_note": "Disease — requires fungicide, not fertiliser.",
        },
        "Nitrogen_Magnesium": {
            "region": "Older leaves — interveinal areas",
            "description": (
                "Combined N + Mg deficiency: yellowing with distinct interveinal "
                "chlorosis pattern."
            ),
            "action": (
                "Apply ammonium nitrate + Epsom salt (MgSO₄) foliar spray at 2 %."
            ),
            "severity_note": "Both nutrients affect chlorophyll production.",
        },
    },

    # ================================================================
    #  BANANA
    # ================================================================
    "banana": {
        "Healthy": {
            "region": "Entire leaf",
            "description": "No visible nutrient deficiency.",
            "action": "Continue current fertilisation schedule. Monitor regularly.",
            "severity_note": "No corrective action required.",
        },
        "Boron": {
            "region": "Young leaves and growing points",
            "description": (
                "Deformed / curled new leaves, white streaks, thickened lamina."
            ),
            "action": (
                "Apply borax (Na₂B₄O₇) at 10-20 g/plant, or foliar spray "
                "of 0.2 % boric acid."
            ),
            "severity_note": "Boron is immobile — symptoms appear on newest growth.",
        },
        "Calcium": {
            "region": "Young leaves and leaf margins",
            "description": (
                "Distorted new growth, marginal necrosis, weak cell walls."
            ),
            "action": (
                "Apply gypsum (CaSO₄) or calcium nitrate. Foliar spray of "
                "0.5 % CaCl₂ for fast correction."
            ),
            "severity_note": "Calcium is immobile — check soil pH (optimal 5.5-7.0).",
        },
        "Iron": {
            "region": "Young / new leaves",
            "description": (
                "Interveinal chlorosis on young leaves (veins stay green, "
                "lamina turns yellow)."
            ),
            "action": (
                "Foliar spray of 0.5 % ferrous sulfate (FeSO₄). Check soil "
                "pH — iron lock-out occurs above pH 7."
            ),
            "severity_note": "Iron is immobile — symptoms always on youngest leaves.",
        },
        "Magnesium": {
            "region": "Older leaves — interveinal areas",
            "description": (
                "Interveinal chlorosis on older leaves; green veins, yellow lamina."
            ),
            "action": (
                "Apply Epsom salt (MgSO₄) foliar spray at 2 % or soil drench "
                "(50-100 g/plant)."
            ),
            "severity_note": "Mg is mobile — older leaves sacrifice Mg for new growth.",
        },
        "Potassium": {
            "region": "Older leaf margins",
            "description": (
                "Rapid yellowing of older leaves, marginal scorch, premature "
                "senescence. Orange / yellow leaf margins."
            ),
            "action": (
                "Apply MOP (KCl) at 200-300 g/plant/year in splits. Banana is "
                "a very heavy K feeder."
            ),
            "severity_note": "K is critical for bunch development in banana.",
        },
        "Sulphur": {
            "region": "Young leaves (uniform yellowing)",
            "description": (
                "Uniform pale yellow on young leaves (unlike N which affects old "
                "leaves)."
            ),
            "action": (
                "Apply ammonium sulfate or gypsum. Foliar spray of 0.5 % "
                "potassium sulfate."
            ),
            "severity_note": "Sulphur is semi-mobile — symptoms on newer leaves.",
        },
        "Zinc": {
            "region": "Young leaves — interveinal areas",
            "description": (
                "Small, narrow leaves with interveinal chlorosis ('little leaf')."
            ),
            "action": (
                "Foliar spray of 0.5 % ZnSO₄. Soil application 25 g ZnSO₄/plant."
            ),
            "severity_note": "Zinc is immobile — symptoms appear on youngest growth.",
        },
    },

    # ================================================================
    #  BITTER GOURD
    # ================================================================
    "bitter_gourd": {
        "Healthy": {
            "region": "Entire leaf",
            "description": "No visible nutrient deficiency.",
            "action": "Continue current fertilisation schedule. Monitor regularly.",
            "severity_note": "No corrective action required.",
        },
        "Nitrogen": {
            "region": "Older / lower leaves",
            "description": (
                "General yellowing of older leaves, stunted vine growth, "
                "reduced fruiting."
            ),
            "action": (
                "Apply urea (46-0-0) at 5-10 g/plant or 2 % urea foliar spray. "
                "Split application recommended."
            ),
            "severity_note": "Nitrogen is critical for vine growth in bitter gourd.",
        },
        "Nitrogen_Potassium": {
            "region": "Widespread — older leaves and margins",
            "description": (
                "Combined N + K deficiency: vine vigour and fruit development "
                "are severely impacted."
            ),
            "action": (
                "Apply balanced NPK (19-19-19). Supplement with urea and MOP."
            ),
            "severity_note": "Combined deficiency — urgent balanced fertilisation.",
        },
        "Potassium": {
            "region": "Leaf margins and tips",
            "description": "Marginal scorch on older leaves, poor fruit quality.",
            "action": (
                "Apply K₂SO₄ or KCl at 10-15 g/plant."
            ),
            "severity_note": "K essential for fruit quality and disease resistance.",
        },
        "Magnesium": {
            "region": "Older leaves — interveinal areas",
            "description": "Interveinal chlorosis, reduced photosynthesis.",
            "action": "Foliar spray of 2 % MgSO₄ (Epsom salt). Repeat every 2 weeks.",
            "severity_note": "Mg is mobile — symptoms on oldest leaves first.",
        },
        "Nitrogen_Magnesium": {
            "region": "Older leaves — interveinal areas",
            "description": (
                "Combined N + Mg deficiency: general yellowing with distinct "
                "interveinal chlorosis on older leaves."
            ),
            "action": (
                "Apply urea / ammonium nitrate + Epsom salt (MgSO₄) 2 % foliar spray."
            ),
            "severity_note": "Both nutrients are essential for chlorophyll production.",
        },
        "Potassium_Magnesium": {
            "region": "Interveinal areas and leaf margins",
            "description": (
                "Combined K + Mg deficiency: interveinal chlorosis with "
                "marginal scorching on older leaves."
            ),
            "action": (
                "Apply K-Mag (langbeinite) or MOP + 2 % MgSO₄ foliar spray."
            ),
            "severity_note": "Mg and K both impact photosynthesis and fruit fill.",
        },
        "Phosphorus": {
            "region": "Older leaves, roots",
            "description": (
                "Dark green to purplish leaves, stunted growth, poor root "
                "development."
            ),
            "action": (
                "Apply single superphosphate (SSP) or DAP at 40-60 kg P₂O₅/ha "
                "as basal."
            ),
            "severity_note": "P is critical for root and early growth. Apply early.",
        },
    },

    # ================================================================
    #  RICE
    # ================================================================
    "rice": {
        "Nitrogen": {
            "region": "Older / lower leaves, whole plant",
            "description": (
                "Pale green to yellow leaves starting from older leaves, "
                "reduced tillering, stunted growth."
            ),
            "action": (
                "Apply urea at 30-50 kg/ha in standing water. Split into "
                "3 doses: basal, tillering, panicle initiation."
            ),
            "severity_note": (
                "Most common rice deficiency. Critical for tillering & grain filling."
            ),
        },
        "Phosphorus": {
            "region": "Older leaves, root zone",
            "description": (
                "Dark green to purplish leaves, reduced root development, "
                "delayed maturity."
            ),
            "action": (
                "Apply SSP or DAP at 40-60 kg P₂O₅/ha as basal dose before "
                "transplanting."
            ),
            "severity_note": "P is critical for root development. Apply early.",
        },
        "Potassium": {
            "region": "Leaf tips and margins of older leaves",
            "description": (
                "Brown / scorched leaf tips, lodging susceptibility, increased "
                "disease incidence."
            ),
            "action": (
                "Apply MOP (KCl) at 40-60 kg K₂O/ha. Split: 50 % basal + "
                "50 % at panicle initiation."
            ),
            "severity_note": (
                "K improves disease resistance and grain quality. Critical later."
            ),
        },
    },

    # ================================================================
    #  COFFEE
    # ================================================================
    "coffee": {
        "boron-B": {
            "region": "Young leaves and apical growing tips",
            "description": (
                "Distorted, curled or small young leaves with necrotic tips "
                "and dieback of shoot tips."
            ),
            "action": (
                "Apply borax at 10-15 g/bush or foliar spray of 0.2 % solubor / "
                "boric acid during active flush."
            ),
            "severity_note": "Boron is immobile — affects newest leaves and fruit set.",
        },
        "calcium-Ca": {
            "region": "Young leaves and margins",
            "description": (
                "Cupping or downward hooking of young leaves with pale margins "
                "and weak tissue growth."
            ),
            "action": (
                "Apply agricultural lime or gypsum (CaSO₄) based on soil pH, or "
                "0.5 % calcium nitrate foliar spray."
            ),
            "severity_note": "Calcium is immobile — check acidic coffee soil pH (5.5-6.5).",
        },
        "iron-Fe": {
            "region": "Youngest leaves — interveinal areas",
            "description": (
                "Sharp interveinal chlorosis on new leaves while fine veins "
                "stay dark green."
            ),
            "action": (
                "Foliar spray of 0.5 % ferrous sulfate (FeSO₄) or chelated Fe-EDTA. "
                "Correct waterlogging or high pH."
            ),
            "severity_note": "Iron is immobile — symptoms appear first on young flushes.",
        },
        "magnesium-Mg": {
            "region": "Older leaves — interveinal areas",
            "description": (
                "Yellowing between veins of older leaves forming a chevron / "
                "herringbone pattern; veins stay green."
            ),
            "action": (
                "Apply magnesium sulfate (Epsom salt) 2 % foliar spray or "
                "dolomitic limestone to soil."
            ),
            "severity_note": "Mg is mobile — older leaves show symptoms first during berry fill.",
        },
        "manganese-Mn": {
            "region": "Young to middle leaves — interveinal chlorosis",
            "description": (
                "Pale mottled interveinal yellowing on young leaves without "
                "sharp green fine-vein contrast."
            ),
            "action": (
                "Foliar spray of 0.5 % manganese sulfate (MnSO₄) with lime buffer."
            ),
            "severity_note": "Manganese is immobile — common in overly limed soils.",
        },
        "more-deficiencies": {
            "region": "Multiple leaf zones (combined stress)",
            "description": (
                "Simultaneous symptoms of multiple macro- or micronutrient "
                "deficiencies across foliage."
            ),
            "action": (
                "Perform soil and leaf tissue testing. Apply balanced NPK plus "
                "chelated micronutrient foliar mixture."
            ),
            "severity_note": "Multi-nutrient stress — confirm exact deficits via soil test.",
        },
        "nitrogen-N": {
            "region": "Older / lower leaves",
            "description": (
                "Uniform pale green to yellow older leaves, sparse foliage, "
                "and reduced berry development."
            ),
            "action": (
                "Apply urea (46-0-0) or ammonium sulfate in split soil doses; "
                "2 % urea foliar spray for quick recovery."
            ),
            "severity_note": "Nitrogen is mobile — critical during vegetative flush and berry fill.",
        },
        "phosphorus-P": {
            "region": "Older leaves and root zone",
            "description": (
                "Dark dull green to bronzed/purplish older leaves with weak "
                "root growth and premature leaf drop."
            ),
            "action": (
                "Apply single superphosphate (SSP) or rock phosphate around "
                "drip zone with organic mulch."
            ),
            "severity_note": "Phosphorus supports root establishment and flowering.",
        },
        "potasium-K": {
            "region": "Older leaf margins and tips",
            "description": (
                "Brown marginal scorching starting at leaf tips on older leaves, "
                "poor berry size and weight."
            ),
            "action": (
                "Apply muriate of potash (KCl) or potassium sulfate (K₂SO₄) "
                "in split applications before/during berry fill."
            ),
            "severity_note": "Potassium demand peaks during cherry expansion and ripening.",
        },
    },

    # ================================================================
    #  CUCUMBER
    # ================================================================
    "cucumber": {
        "healthy": {
            "region": "Entire leaf",
            "description": "No visible nutrient deficiency symptoms.",
            "action": "Continue current fertilisation schedule. Monitor regularly.",
            "severity_note": "No corrective action required.",
        },
        "N": {
            "region": "Older / lower leaves",
            "description": (
                "Uniform pale green to yellow chlorosis starting on older "
                "leaves; slow vine elongation."
            ),
            "action": (
                "Apply urea (46-0-0) at 5-10 g/plant or 1.5-2 % urea foliar "
                "spray; maintain steady fertigation."
            ),
            "severity_note": "Nitrogen is mobile — symptoms always start on oldest leaves.",
        },
        "K": {
            "region": "Older leaf margins and tips",
            "description": (
                "Yellowing and brown scorching along leaf margins with slight "
                "upward cupping; misshapen fruits."
            ),
            "action": (
                "Apply potassium sulfate (K₂SO₄) or potassium nitrate at "
                "10-15 g/plant or fertigation."
            ),
            "severity_note": "Potassium is vital for cucumber fruit firmness and yield.",
        },
        "N_K": {
            "region": "Widespread — older leaves and leaf margins",
            "description": (
                "Combined Nitrogen and Potassium deficiency: general leaf "
                "yellowing paired with brown marginal scorch."
            ),
            "action": (
                "Apply balanced NPK (19-19-19) or potassium nitrate (13-0-45) "
                "plus supplemental urea."
            ),
            "severity_note": "Combined N + K deficit severely limits vine vigour and fruiting.",
        },
    },

    # ================================================================
    #  EGGPLANT
    # ================================================================
    "eggplant": {
        "Healthy": {
            "region": "Entire leaf",
            "description": "No visible nutrient deficiency symptoms.",
            "action": "Continue current fertilisation schedule. Monitor regularly.",
            "severity_note": "No corrective action required.",
        },
        "Nitrogen": {
            "region": "Older / lower leaves",
            "description": (
                "Uniform yellowing of older leaves, smaller new leaves, and "
                "reduced branching and flowering."
            ),
            "action": (
                "Side-dress urea at 10-15 g/plant or spray 2 % urea solution "
                "at weekly intervals."
            ),
            "severity_note": "Nitrogen is mobile — appears on lower canopy first.",
        },
        "Potassium": {
            "region": "Older leaf margins and interveinal edges",
            "description": (
                "Marginal chlorosis turning into dark brown necrosis/scorch; "
                "poor fruit gloss and weight."
            ),
            "action": (
                "Apply muriate of potash (KCl) or potassium sulfate (K₂SO₄) "
                "at 10-15 g/plant."
            ),
            "severity_note": "Potassium supports flower retention, fruit quality, and stress tolerance.",
        },
        "Nitrogen_Potassium": {
            "region": "Widespread — older leaves and margins",
            "description": (
                "Combined N + K deficiency: pale yellow lamina with scorched "
                "leaf borders."
            ),
            "action": (
                "Apply water-soluble NPK (19-19-19) or potassium nitrate "
                "supplemented with urea."
            ),
            "severity_note": "Dual deficiency — requires prompt balanced NPK correction.",
        },
    },

    # ================================================================
    #  TOMATO
    # ================================================================
    "tomato": {
        "healthy": {
            "region": "Entire leaf",
            "description": "No visible nutrient deficiency symptoms.",
            "action": "Continue current fertilisation schedule. Monitor regularly.",
            "severity_note": "No corrective action required.",
        },
        "N": {
            "region": "Older / lower leaves",
            "description": (
                "Pale green to yellow older leaves, thin stems, and slowed "
                "vegetative growth."
            ),
            "action": (
                "Apply urea or calcium ammonium nitrate at 10 g/plant, or "
                "1.5-2 % urea foliar spray."
            ),
            "severity_note": "Nitrogen is mobile — symptoms start on oldest leaves.",
        },
        "K": {
            "region": "Older leaf margins and tips",
            "description": (
                "Marginal yellowing and brown scorching on older leaflets, "
                "uneven fruit ripening."
            ),
            "action": (
                "Apply potassium sulfate (K₂SO₄) or potassium nitrate (13-0-45) "
                "at 10-15 g/plant."
            ),
            "severity_note": "Potassium is crucial during fruit set and ripening.",
        },
        "N_K": {
            "region": "Widespread — older leaves and leaflet margins",
            "description": (
                "Combined N + K deficiency: general chlorosis accompanied by "
                "marginal necrosis on older leaves."
            ),
            "action": (
                "Apply balanced NPK (19-19-19) or potassium nitrate plus "
                "nitrogen top-dressing."
            ),
            "severity_note": "Combined deficiency — address promptly to protect fruit yield.",
        },
    },
}


DISPLAY_NAMES = {
    "potasium-K": "Potassium (K)",
    "boron-B": "Boron (B)",
    "calcium-Ca": "Calcium (Ca)",
    "iron-Fe": "Iron (Fe)",
    "magnesium-Mg": "Magnesium (Mg)",
    "manganese-Mn": "Manganese (Mn)",
    "nitrogen-N": "Nitrogen (N)",
    "phosphorus-P": "Phosphorus (P)",
    "more-deficiencies": "Multiple deficiencies",
    "healthy": "Healthy",
    "N": "Nitrogen (N)",
    "K": "Potassium (K)",
    "N_K": "Nitrogen + Potassium",
    "Nitrogen_Potassium": "Nitrogen + Potassium",
    "Nitrogen_Magnesium": "Nitrogen + Magnesium",
    "Potassium_Magnesium": "Potassium + Magnesium",
    "Powdery_Mildew": "Powdery Mildew",
}


def pretty_class_name(name):
    """Return a clean human-readable label for a model class key."""
    return DISPLAY_NAMES.get(name, name.replace("_", " "))


def get_recommendations(crop_key, class_name):
    """Return the recommendation dict for one (crop, class) pair."""
    crop = RECOMMENDATIONS.get(crop_key, {})
    if class_name in crop:
        return crop[class_name]
    return {
        "region": "See leaf analysis",
        "description": (
            f"{class_name} condition detected. Consult an agronomist."
        ),
        "action": "Perform soil testing and consult local extension services.",
        "severity_note": "Refer to crop-specific nutrient management guidelines.",
    }


def get_all_recommendations(crop_key):
    """Return the full recommendation dict for a crop."""
    return RECOMMENDATIONS.get(crop_key, {})
