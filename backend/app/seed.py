from sqlalchemy import select
from sqlalchemy.orm import Session
from .models import (
    Action,
    Assertion,
    Blocker,
    Decision,
    Framework,
    FrameworkAssertion,
    FrameworkDomain,
    MarketAnswer,
    MarketQuestion,
    Thesis,
)

FRAMEWORK_CODE = "PREMIUM-STEAKHOUSE-EXPANSION"
FRAMEWORK_THESIS = (
    "[Concept] can establish a commercially sustainable premium destination "
    "restaurant in [Market] by attracting sufficient affluent, visitor and "
    "corporate demand, securing an operationally suitable site, and achieving "
    "acceptable returns on invested capital."
)

# Product methodology seed. Every statement is a question to test, never a fact.
FRAMEWORK_DOMAINS = [
    ("MARKET", "Market", "Demand, competition and operating-market fundamentals.", [
        ("MKT-01", "The target market contains sufficient affluent demand to support premium average spend.", "Tests whether the addressable resident base matches the concept's price position.", "CRITICAL", "CRITICAL", True),
        ("MKT-02", "Premium dining is culturally and commercially established in the target market.", "Tests whether customers already understand and purchase premium restaurant occasions.", "HIGH", "HIGH", True),
        ("MKT-03", "The market contains enough destination-dining demand beyond immediate footfall.", "A destination concept must attract deliberate journeys rather than rely only on passing trade.", "HIGH", "HIGH", True),
        ("MKT-04", "International and domestic visitor demand can materially support revenue.", "Tests the role visitors may play without assuming their volume or spend.", "MEDIUM", "HIGH", False),
        ("MKT-05", "Corporate and business dining can support weekday utilisation.", "Tests whether business occasions can reduce weekday demand concentration.", "HIGH", "HIGH", True),
        ("MKT-06", "The competitive environment leaves room for meaningful differentiation.", "Tests whether the concept can own a credible position among direct and indirect competitors.", "CRITICAL", "CRITICAL", True),
        ("MKT-07", "The labour market can support premium culinary and service standards.", "Tests whether recruitment, retention and training can sustain the promised experience.", "HIGH", "HIGH", True),
    ]),
    ("AREA", "Area", "Catchment quality, access, behaviour and place-brand fit.", [
        ("ARE-01", "The selected area contains a sufficient concentration of target customers.", "Tests whether relevant resident, visitor and professional audiences are concentrated nearby.", "CRITICAL", "CRITICAL", True),
        ("ARE-02", "The area is accessible from multiple affluent residential and commercial catchments.", "Tests whether the location can draw from more than one demand pool.", "HIGH", "HIGH", True),
        ("ARE-03", "Journey reliability is acceptable during peak periods and adverse weather.", "Tests whether practical travel conditions undermine destination intent.", "HIGH", "HIGH", True),
        ("ARE-04", "The area supports evening and weekend destination behaviour.", "Tests whether customer behaviour aligns with the concept's core trading periods.", "HIGH", "MEDIUM", True),
        ("ARE-05", "Nearby hotels, offices, residences and complementary venues strengthen demand.", "Tests the quality and diversity of surrounding demand generators.", "MEDIUM", "MEDIUM", False),
        ("ARE-06", "The area's brand perception is compatible with premium positioning.", "Tests whether place reputation reinforces rather than dilutes the proposition.", "HIGH", "HIGH", True),
    ]),
    ("SITE", "Site", "Physical, operational, lease and permission suitability.", [
        ("SIT-01", "The site has sufficient capacity for the intended seat count and operating model.", "Tests whether usable space supports the commercial and service model.", "CRITICAL", "CRITICAL", True),
        ("SIT-02", "Visibility and arrival experience support destination positioning.", "Tests whether discovery, frontage and arrival reinforce a premium occasion.", "HIGH", "HIGH", True),
        ("SIT-03", "Vehicle access, parking and drop-off arrangements are adequate.", "Tests whether dominant customer arrival modes can be served reliably.", "HIGH", "HIGH", True),
        ("SIT-04", "The building permits required extraction, charcoal cooking and back-of-house infrastructure.", "Tests whether core kitchen systems are technically and legally feasible.", "CRITICAL", "CRITICAL", True),
        ("SIT-05", "Ceiling height, frontage and layout can support the intended guest experience.", "Tests whether the physical envelope can deliver the design and operating brief.", "HIGH", "HIGH", True),
        ("SIT-06", "The lease structure protects the investment over the required payback period.", "Tests tenure, options, obligations and protections against the capital commitment.", "CRITICAL", "CRITICAL", True),
        ("SIT-07", "The site can operate without unacceptable neighbour, licensing or access restrictions.", "Tests constraints that could impair hours, capacity, cooking or guest access.", "HIGH", "HIGH", True),
    ]),
    ("FINANCIAL", "Financial", "Commercial resilience, capital efficiency and return requirements.", [
        ("FIN-01", "Expected revenue supports occupancy costs within the group's accepted range.", "Tests whether the rent burden is sustainable under credible trading assumptions.", "CRITICAL", "CRITICAL", True),
        ("FIN-02", "Required capital expenditure is proportionate to expected returns.", "Tests whether the investment scale is justified by risk-adjusted commercial benefit.", "CRITICAL", "CRITICAL", True),
        ("FIN-03", "Downside, base and upside scenarios remain decision-useful.", "Requires explicit scenarios so the decision is not dependent on one forecast.", "HIGH", "HIGH", True),
        ("FIN-04", "Labour and food-cost assumptions are achievable.", "Tests whether major controllable costs reflect realistic operating conditions.", "HIGH", "HIGH", True),
        ("FIN-05", "The lease term is sufficient to recover the initial investment.", "Tests whether secure trading tenure matches the payback requirement.", "CRITICAL", "CRITICAL", True),
        ("FIN-06", "The investment can achieve the organisation's minimum return threshold.", "Tests the proposal against the capital owner's stated hurdle.", "CRITICAL", "CRITICAL", True),
    ]),
    ("RISK", "Risk", "Concentration, regulatory, macroeconomic and failure-mode resilience.", [
        ("RSK-01", "The decision is not excessively dependent on one customer segment.", "Tests demand concentration and the resilience of the revenue mix.", "HIGH", "HIGH", True),
        ("RSK-02", "Regulatory and licensing risks are understood and manageable.", "Tests whether approvals, restrictions and compliance obligations are tolerable.", "CRITICAL", "CRITICAL", True),
        ("RSK-03", "Currency and economic volatility do not make the investment unacceptable.", "Tests exposure to demand shocks, imported inputs and capital-value movement.", "HIGH", "HIGH", True),
        ("RSK-04", "The concept remains differentiated if competitors respond.", "Tests whether competitive advantage can survive imitation or new entry.", "MEDIUM", "HIGH", False),
        ("RSK-05", "The principal failure scenarios have identifiable mitigations.", "Requires explicit downside causes, warning signals and practical responses.", "CRITICAL", "CRITICAL", True),
    ]),
]

def ensure_framework_library(db: Session) -> Framework:
    framework = db.scalar(select(Framework).where(Framework.code == FRAMEWORK_CODE))
    values = dict(
        name="Premium Steakhouse Expansion",
        description=(
            "A disciplined methodology for testing premium destination restaurant "
            "expansion before committing capital."
        ),
        version="0.1",
        decision_type="Market and site expansion",
        concept_type="Premium destination steakhouse",
        status="ACTIVE",
        thesis_template=FRAMEWORK_THESIS,
    )
    if framework is None:
        framework = Framework(code=FRAMEWORK_CODE, **values)
        db.add(framework)
        db.flush()
    else:
        for key, value in values.items():
            setattr(framework, key, value)

    for domain_order, (code, name, description, assertions) in enumerate(
        FRAMEWORK_DOMAINS, start=1
    ):
        domain = db.scalar(select(FrameworkDomain).where(
            FrameworkDomain.framework_id == framework.id,
            FrameworkDomain.code == code,
        ))
        if domain is None:
            domain = FrameworkDomain(
                framework_id=framework.id,
                code=code,
                name=name,
                description=description,
                sort_order=domain_order,
            )
            db.add(domain)
            db.flush()
        domain.name = name
        domain.description = description
        domain.sort_order = domain_order
        for assertion_order, item in enumerate(assertions, start=1):
            assertion_code, statement, rationale, importance, burden, required = item
            definition = db.scalar(select(FrameworkAssertion).where(
                FrameworkAssertion.framework_domain_id == domain.id,
                FrameworkAssertion.code == assertion_code,
            ))
            if definition is None:
                definition = FrameworkAssertion(
                    framework_domain_id=domain.id, code=assertion_code
                )
                db.add(definition)
            definition.statement_template = statement
            definition.rationale = rationale
            definition.category = code
            definition.default_importance = importance
            definition.default_burden_of_proof = burden
            definition.required = required
            definition.sort_order = assertion_order
    db.commit()
    db.refresh(framework)
    return framework

QUESTION_LIBRARY = [
    ("DEM-001", "Demographics", "What is the population of the target city and wider metropolitan area?", "Record both city proper and metro population where boundaries differ.", "NUMBER", 1.0),
    ("DEM-002", "Demographics", "What is the recent population growth rate?", "Use a consistent period and identify whether growth is organic, migration-led or administrative.", "PERCENT", 0.8),
    ("DEM-003", "Demographics", "What is the working-age population?", "Prefer ages 20–64 or the closest available local definition.", "NUMBER", 0.8),
    ("DEM-004", "Demographics", "How large is the affluent resident catchment?", "Estimate households or individuals within relevant high-income bands.", "TEXT", 1.2),
    ("DEM-005", "Demographics", "How many high-net-worth individuals are based in the market?", "Use a recognised wealth report and state its definition of HNWI.", "NUMBER", 1.2),
    ("DEM-006", "Demographics", "What expatriate communities are present and where are they concentrated?", "Identify both approximate scale and geographic concentration.", "TEXT", 0.9),

    ("ECO-001", "Economy", "What is the city or metropolitan GDP?", "State currency, price basis and year.", "MONEY", 1.0),
    ("ECO-002", "Economy", "What is GDP per capita or the closest city-level proxy?", "Use the most comparable city-level measure available.", "MONEY", 1.0),
    ("ECO-003", "Economy", "What is the recent economic growth rate?", "Use real growth where possible.", "PERCENT", 0.9),
    ("ECO-004", "Economy", "What is average disposable household income?", "Prefer household disposable income over gross salary.", "MONEY", 1.1),
    ("ECO-005", "Economy", "Which industries and employers drive premium dining demand?", "Identify major offices, finance, technology, legal, tourism and luxury sectors.", "TEXT", 1.0),
    ("ECO-006", "Economy", "How exposed is the market to currency, inflation or political risk?", "Summarise material macroeconomic risks affecting demand or cost.", "TEXT", 0.9),

    ("TOU-001", "Tourism", "How many international visitors arrive annually?", "Use the latest normalised full year and note whether data is city, airport or national.", "NUMBER", 1.1),
    ("TOU-002", "Tourism", "How many domestic visitors arrive annually?", "Separate overnight visitors from day trips where possible.", "NUMBER", 0.8),
    ("TOU-003", "Tourism", "What is average visitor spend and length of stay?", "Record both measures and source year.", "TEXT", 1.0),
    ("TOU-004", "Tourism", "What is the monthly tourism seasonality pattern?", "Identify peak, shoulder and low months.", "TEXT", 1.0),
    ("TOU-005", "Tourism", "How many four- and five-star hotels operate in the target catchment?", "Prefer room count as well as property count.", "NUMBER", 1.0),
    ("TOU-006", "Tourism", "What major events, conventions or attractions create demand?", "Include recurring events and large venues.", "TEXT", 0.8),

    ("DIN-001", "Dining Market", "What is the estimated size and growth of the premium restaurant market?", "Use market research or a transparent proxy calculation.", "TEXT", 1.3),
    ("DIN-002", "Dining Market", "What is typical spend per head at premium restaurants?", "Record weekday and weekend differences where available.", "MONEY", 1.3),
    ("DIN-003", "Dining Market", "How often does the target customer dine out?", "Use survey data or triangulated behavioural evidence.", "TEXT", 1.0),
    ("DIN-004", "Dining Market", "How developed is the market for premium steak and dry-aged beef?", "Assess awareness, existing supply and willingness to pay.", "TEXT", 1.4),
    ("DIN-005", "Dining Market", "What are the strongest premium dining districts?", "Explain why customers choose each district.", "TEXT", 1.0),
    ("DIN-006", "Dining Market", "How important are lunch, dinner, late-night and weekend occasions?", "Identify the strongest trading occasions for the concept.", "TEXT", 1.0),

    ("COM-001", "Competition", "Who are the direct premium steakhouse competitors?", "List concept, location, spend, capacity and positioning.", "TEXT", 1.4),
    ("COM-002", "Competition", "Who are the indirect premium dining competitors?", "Include seafood, Italian, Japanese, hotel dining and other celebration venues.", "TEXT", 1.0),
    ("COM-003", "Competition", "How busy are leading competitors by daypart and day of week?", "Use direct observation, booking availability and review velocity.", "TEXT", 1.3),
    ("COM-004", "Competition", "What customer complaints recur across competitor reviews?", "Separate service, food, value, atmosphere and accessibility.", "TEXT", 1.0),
    ("COM-005", "Competition", "What market gap could the proposed concept credibly own?", "State a defensible differentiation rather than a slogan.", "TEXT", 1.5),

    ("ACC-001", "Accessibility", "How strong is international and domestic air connectivity?", "Include direct routes, passenger volume and airport access time.", "TEXT", 0.9),
    ("ACC-002", "Accessibility", "How severe is congestion and how does it affect destination dining?", "Assess realistic peak travel times between key catchments.", "TEXT", 1.1),
    ("ACC-003", "Accessibility", "How important are private cars, taxis, ride-hailing and public transport?", "Describe the dominant arrival modes for premium diners.", "TEXT", 1.0),
    ("ACC-004", "Accessibility", "What parking expectations exist for premium restaurants?", "Record expected spaces, valet norms and customer sensitivity.", "TEXT", 1.0),

    ("SUP-001", "Supply & Operations", "Can premium imported and local beef be sourced reliably?", "Identify suppliers, lead times, tariffs and continuity risk.", "TEXT", 1.3),
    ("SUP-002", "Supply & Operations", "What are indicative labour costs for key restaurant roles?", "Include management, kitchen, service and statutory employment costs.", "MONEY", 1.0),
    ("SUP-003", "Supply & Operations", "What are indicative commercial rents in viable districts?", "Normalise rent by area and include service charges.", "MONEY", 1.2),
    ("SUP-004", "Supply & Operations", "What licensing, alcohol, fire and charcoal-cooking constraints apply?", "Identify approvals, typical timelines and material restrictions.", "TEXT", 1.4),
    ("SUP-005", "Supply & Operations", "How available are experienced hospitality staff?", "Assess quality, turnover, language and training requirements.", "TEXT", 1.0),

    ("STR-001", "Strategic Fit", "Why does this market fit the concept demand profile?", "Connect evidence directly to the concept's customer, price and operating model.", "TEXT", 1.5),
    ("STR-002", "Strategic Fit", "What are the three strongest reasons to enter this market?", "Rank reasons by evidence strength.", "TEXT", 1.2),
    ("STR-003", "Strategic Fit", "What are the three strongest reasons not to enter this market?", "Include demand, operational, financial and governance concerns.", "TEXT", 1.2),
    ("STR-004", "Strategic Fit", "What assumptions could most easily invalidate the opportunity?", "Identify assumptions that require explicit testing.", "TEXT", 1.4),
]

def ensure_question_library(db: Session) -> None:
    existing_codes = set(db.scalars(select(MarketQuestion.code)).all())
    for sort_order, item in enumerate(QUESTION_LIBRARY, start=1):
        code, section, prompt, guidance, answer_type, weight = item
        if code not in existing_codes:
            db.add(MarketQuestion(
                code=code,
                section=section,
                prompt=prompt,
                guidance=guidance,
                answer_type=answer_type,
                weight=weight,
                sort_order=sort_order,
                required=True,
            ))
    db.commit()

def ensure_answers(db: Session, decision: Decision) -> None:
    questions = db.scalars(select(MarketQuestion).order_by(MarketQuestion.sort_order)).all()
    existing = set(db.scalars(
        select(MarketAnswer.question_id).where(MarketAnswer.decision_id == decision.id)
    ).all())
    for question in questions:
        if question.id not in existing:
            db.add(MarketAnswer(decision_id=decision.id, question_id=question.id))
    db.commit()

def seed_database(db: Session) -> None:
    ensure_framework_library(db)
    ensure_question_library(db)

    existing = db.scalar(select(Decision).where(Decision.code == "BNC-MNL-001"))
    if not existing:
        existing = Decision(
            code="BNC-MNL-001",
            title="Boy'N'Cow Manila Site Selection",
            question="Which Manila location should Boy'N'Cow secure for its next flagship restaurant?",
            concept="Boy'N'Cow",
            target_market="Metro Manila, Philippines",
            status="ACTIVE",
            stage="SITE",
            confidence=64,
            readiness=51,
            owner="Ashley Ahmet",
        )
        existing.actions = [
            Action(
                title="Complete the Ortigas versus Macapagal site comparison",
                explanation="Rent and physical details are known, but catchment, access, demand generators and commercial viability are not yet compared consistently.",
                priority="HIGH",
            )
        ]
        existing.blockers = [
            Blocker(title="No comparable five-year financial model for shortlisted sites", severity="CRITICAL"),
            Blocker(title="Lease obligations and landlord contributions remain unverified", severity="MATERIAL"),
        ]
        db.add(existing)
        db.commit()
        db.refresh(existing)

    kl = db.scalar(select(Decision).where(Decision.code == "BNC-KUL-001"))
    if not kl:
        kl = Decision(
            code="BNC-KUL-001",
            title="Boy'N'Cow Kuala Lumpur Market Entry",
            question="Should Boy'N'Cow enter Kuala Lumpur, and which district offers the strongest commercial fit?",
            concept="Boy'N'Cow",
            target_market="Kuala Lumpur, Malaysia",
            status="ACTIVE",
            stage="AREA",
            confidence=43,
            readiness=32,
            owner="Ashley Ahmet",
        )
        kl.actions = [
            Action(
                title="Complete the Mont Kiara versus KLCC comparison",
                explanation="Compare affluent residents, hotels, offices, rents, access and premium steak competition using the same evidence standard.",
                priority="HIGH",
            )
        ]
        db.add(kl)
        db.commit()
        db.refresh(kl)

    for decision in db.scalars(select(Decision)).all():
        ensure_answers(db, decision)

    # Development seed only: an assertion to demonstrate the evidence workflow.
    # It intentionally has no evidence, source, URL, or fabricated statistics.
    manila = db.scalar(select(Decision).where(Decision.code == "BNC-MNL-001"))
    if manila and not db.scalar(
        select(Assertion).where(Assertion.decision_id == manila.id)
    ):
        db.add(Assertion(
            decision_id=manila.id,
            statement="Metro Manila has sufficient affluent demand to support a premium destination steakhouse.",
            category="MARKET",
            confidence=50,
            importance="HIGH",
            status="RESEARCHING",
            origin="USER",
            burden_of_proof="HIGH",
        ))
        db.commit()

    if manila and not db.scalar(
        select(Thesis).where(Thesis.decision_id == manila.id)
    ):
        db.add(Thesis(
            decision_id=manila.id,
            statement=(
                "Boy'N'Cow can become a leading premium destination steakhouse "
                "in Metro Manila by attracting affluent residents, international "
                "visitors and corporate dining while achieving acceptable "
                "commercial returns."
            ),
            objective=(
                "Development product seed: define the proposition that research "
                "and evidence must test."
            ),
        ))
        db.commit()

    suggestions = [
        (
            "Luxury hotel concierge referrals materially influence first-time customer acquisition.",
            "Suggested because the concept is positioned as destination dining and the target market includes international visitors.",
            "MARKET",
            "HIGH",
        ),
        (
            "Corporate dining demand is necessary to sustain premium weekday revenue.",
            "Suggested because the concept targets affluent professionals and business dining occasions.",
            "MARKET",
            "HIGH",
        ),
        (
            "Traffic and seasonal weather may materially reduce destination accessibility.",
            "Suggested because journey reliability may affect whether customers choose a destination restaurant.",
            "RISK",
            "CRITICAL",
        ),
    ]
    if manila:
        existing_statements = set(db.scalars(
            select(Assertion.statement).where(Assertion.decision_id == manila.id)
        ).all())
        for statement, reason, category, burden in suggestions:
            if statement not in existing_statements:
                db.add(Assertion(
                    decision_id=manila.id,
                    statement=statement,
                    reason=reason,
                    category=category,
                    confidence=50,
                    importance="HIGH" if burden != "CRITICAL" else "CRITICAL",
                    burden_of_proof=burden,
                    origin="BLIP",
                    status="PROPOSED",
                ))
        db.commit()
