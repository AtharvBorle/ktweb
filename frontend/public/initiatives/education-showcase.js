/**
 * Minimalist Editorial Split Layout for /initiatives/:category
 * Supports: Education, Health, Sports, Leadership, Politics, and Initiatives
 * - Fixed non-scrolling containers; only the left topic list and right inner content body scroll
 * - Single-image carousel with Left/Right navigation arrows and auto-advance
 * - Dynamic "Other Categories" links below; responsive across desktop, tablet & mobile
 */
(function () {
  'use strict';

  var rawPath = window.location.pathname.toLowerCase().replace(/\/+$/, '').replace(/\/index\.html$/, '');
  var ROUTE_MAP = {
    '/initiatives/education': 'education',
    '/initiatives/health': 'health',
    '/initiatives/sports': 'sports',
    '/initiatives/leadership': 'leadership',
    '/initiatives/politics': 'politics',
    '/initiatives/initiative': 'initiatives',
    '/initiatives/initiatives': 'initiatives',
    '/constituency-projects': 'constituency',
    '/policy-and-parliamentary-work': 'corporation',
    '/blogs': 'blogs',
    '/blog': 'blogs'
  };

  function slugifyCategory(val) {
    return String(val || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  function normalizeCmsSector(sector) {
    var s = String(sector || '').trim().toLowerCase();
    if (s === 'initiative') return 'initiatives';
    if (s === 'constituency-projects' || s === 'constituency initiatives') return 'constituency';
    if (s === 'policy-and-parliamentary-work' || s === 'corporation initiatives' || s === 'in corporation') return 'corporation';
    return s;
  }

  var latestCmsData = null;

  function titleFromSlug(slug) {
    return String(slug || '').split('-').filter(Boolean).map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ') || 'Initiative';
  }

  var queryParams = (typeof URLSearchParams !== 'undefined') ? new URLSearchParams(window.location.search || '') : null;
  var queryCategory = queryParams ? slugifyCategory(queryParams.get('category') || queryParams.get('slug') || '') : '';
  var activeCategoryKey = queryCategory ? (ROUTE_MAP['/initiatives/' + queryCategory] || queryCategory) : ROUTE_MAP[rawPath];
  var IS_DYNAMIC_CATEGORY = false;
  if (!activeCategoryKey && rawPath.indexOf('/initiatives/') === 0) {
    activeCategoryKey = slugifyCategory(rawPath.slice('/initiatives/'.length));
  } else if (!activeCategoryKey && rawPath === '/initiatives') {
    activeCategoryKey = 'initiatives';
  }
  if (!activeCategoryKey) {
    return;
  }

  var IS_STANDALONE_SECTION = activeCategoryKey === 'constituency' || activeCategoryKey === 'corporation' || activeCategoryKey === 'blogs';

  var HOUR_MS = 3600 * 1000;
  var DAY_MS = 24 * HOUR_MS;
  var NOW = Date.now();

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (e) {
      return '';
    }
  }

  var CATEGORY_DATA = {
    education: {
      heading: 'Education',
      heroIntro: "At the heart of Kunal Tilak's commitment to Kasba Peth, Pune lies a dedication to enhancing education opportunities for the youth of the constituency. Recognizing the critical role education plays in shaping young lives, he has championed a range of initiatives aimed at addressing various educational challenges.",
      items: [
        {
          id: 'edu-1',
          category: 'Scholarships',
          title: 'NaMo Vidyanidhi - Scholarships for Meritorious Students',
          publishedAt: NOW - 4 * HOUR_MS,
          relativeLabel: 'Recently',
          paragraphs: [
            'In response to financial constraints faced by underprivileged children aspiring for higher learning, the "NaMo Vidyanidhi" initiative offers annual scholarships of ₹10,000 each to 10,000 meritorious students across Kasba Peth, Pune.',
            'These scholarships are paid directly to the respective schools and educational institutions, ensuring financial assistance reaches deserving families promptly without middlemen, paperwork bottlenecks, or delays. To date, scholarships have already been disbursed to more than 1,000 student beneficiaries.',
            'Dedicated ward-level verification committees partner with school principals, class teachers, and parent representatives to identify diligent students from Class 8 through Class 10 who face economic hardship despite strong academic performance.',
            'Beyond tuition and examination fee relief, the NaMo Vidyanidhi network connects recipients with career mentors, textbook banks, and regular progress reviews so every scholar transitions smoothly into Class 11, diploma courses, and undergraduate studies.',
            'Citizen volunteers, alumni, and local community leaders continue to strengthen the endowment, transforming NaMo Vidyanidhi into a sustainable, citizen-driven movement for educational equity and social mobility.'
          ],
          photos: [
            {
              src: '/_next/static/media/best.f65e5294.jpg',
              caption: 'NaMo Vidyanidhi scholarship recognition & student interaction.'
            },
            {
              src: '/_next/static/media/pic2.5a946e85.jpg',
              caption: 'Parents, educators & students during annual grant distribution.'
            },
            {
              src: '/_next/static/media/slideone1.703831d3.png',
              caption: 'Community student felicitation and mentorship forum.'
            }
          ]
        },
        {
          id: 'edu-2',
          category: 'Smart Classrooms',
          title: 'Smart Classrooms & Visual Display Units in 28 Government Schools',
          publishedAt: NOW - 24 * HOUR_MS,
          relativeLabel: 'One day ago',
          paragraphs: [
            'In partnership with the Ladli Foundation, Kunal Tilak’s office is spearheading the installation of high-definition Visual Display Units and the creation of interactive Smart Classrooms across 28 Government schools in the constituency.',
            'Traditional chalk-and-board teaching often leaves abstract concepts in physics, geometry, biology, and geography difficult to visualize—especially for first-generation school learners. Smart Visual Display Units replace passive memorization with engaging, illustrated lessons.',
            'Each classroom receives curated bilingual digital modules aligned with the state and NCERT syllabus, enabling teachers to pause, annotate, demonstrate 3D scientific models, and conduct interactive classroom quizzes.',
            'To guarantee consistent daily usage, hands-on faculty orientation and technical maintenance visits are conducted throughout the academic calendar, resulting in higher student attendance and noticeable gains in STEM participation.'
          ],
          photos: [
            {
              src: '/_next/static/media/model-government-school.0512ceaa.jpg',
              caption: 'Smart classroom setup equipped with Visual Display Units.'
            },
            {
              src: '/_next/static/media/slideone3.17909d8f.png',
              caption: 'Interactive digital learning session in progress.'
            }
          ]
        },
        {
          id: 'edu-3',
          category: 'Free Coaching',
          title: 'NaMo Vidyakendra - Quality Education & After-School Coaching',
          publishedAt: NOW - 28 * HOUR_MS,
          relativeLabel: 'One day ago',
          paragraphs: [
            'The "NaMo Vidyakendra" initiative addresses inadequate access to quality exam preparation by providing completely free after-school coaching to Class 10 students, connecting them directly with experienced subject teachers.',
            'Many students from working-class neighborhoods lack quiet study spaces or affordable private tuition during their critical board examination year. NaMo Vidyakendra fills this gap with structured evening classes focused on Mathematics, Science, English, and Marathi.',
            'Small batch sizes allow mentors to identify individual learning gaps early, run weekly chapter assessments, and offer dedicated doubt-clearing clinics before board exams.',
            'Currently benefiting over 100 active learners, the program is steadily scaling neighborhood centers across the constituency to enroll 500 underperforming students and eliminate Class 10 dropouts altogether.'
          ],
          photos: []
        },
        {
          id: 'edu-4',
          category: 'Leadership',
          title: 'Youth Can Lead & School Leaders’ Council (40+ Schools)',
          publishedAt: NOW - 5 * DAY_MS,
          relativeLabel: 'One week ago',
          paragraphs: [
            'Youth Can Lead is an intensive 8-week civic leadership fellowship created to empower students through grassroots democracy, urban fieldwork, and direct exposure to policy-making and public administration.',
            'Over 300 young fellows have already graduated from the program, conducting neighborhood civic audits, studying public health and education delivery, and presenting actionable policy recommendations.',
            'Complementing the fellowship, Kunal Tilak established the School Leaders’ Council bringing together elected student representatives from 40+ top schools across the constituency to organize quarterly events on environment, arts, culture, and civic responsibility.'
          ],
          photos: [
            {
              src: '/_next/static/media/youth-can-lead.2458f56b.jpg',
              caption: 'Youth Can Lead fellows presenting civic policy proposals.'
            },
            {
              src: '/_next/static/media/slideone2.92da1120.png',
              caption: 'School Leaders’ Council quarterly summit & student dialogue.'
            }
          ]
        },
        {
          id: 'edu-5',
          category: 'Infrastructure',
          title: 'Model Government School Infrastructure Revamp',
          publishedAt: NOW - 18 * DAY_MS,
          relativeLabel: 'This month',
          paragraphs: [
            'Public schools are being transformed into state-of-the-art model government campuses through sustainable infrastructure upgrades—modernizing classrooms, libraries, science laboratories, and hygienic sanitation blocks.',
            'Working alongside architects, teachers, and parent-teacher associations, each campus redevelopment prioritizes natural ventilation, bright ergonomic seating, clean drinking water stations, and dedicated reading corners.',
            'Barrier-free wheelchair ramps and inclusive pathways have also been integrated so children of all abilities can access every floor and playground with dignity and independence.'
          ],
          photos: [
            {
              src: '/_next/static/media/model-government-school.0512ceaa.jpg',
              caption: 'Modernized public school campus and academic block.'
            },
            {
              src: '/_next/static/media/creating-accessible-public-places.2e160279.jpg',
              caption: 'Accessible ramps and barrier-free student pathways.'
            }
          ]
        },
        {
          id: 'edu-6',
          category: 'Student Welfare',
          title: 'Free Tablets, School Bags & Stationery for 250 Vulnerable Children',
          publishedAt: NOW - 24 * DAY_MS,
          relativeLabel: 'This month',
          paragraphs: [
            'At the School Leaders’ Summit, free digital learning tablets, durable school backpacks, and a complete year’s supply of textbooks and stationery were distributed to 250 school children who lost a parent during the COVID-19 pandemic.',
            'Each tablet was pre-loaded with structured offline video lessons and study guides so students could revise at home regardless of internet connectivity constraints.',
            'Beyond material support, dedicated case coordinators track school enrollment, coordinate fee waivers, and stay in regular contact with guardians so family hardship never disrupts a child’s right to education.'
          ],
          photos: []
        },
        {
          id: 'edu-7',
          category: 'Teacher & Youth Training',
          title: 'NEP Educator Support & Youth Financial Literacy Sessions',
          publishedAt: NOW - 120 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'Recognizing that empowered educators drive lasting academic transformation, targeted training workshops support school teachers in adopting interactive, competency-based pedagogy aligned with the National Education Policy (NEP 2020).',
            'In parallel, Youth Financial Literacy seminars introduce high-school and college students to personal budgeting, responsible digital payments, scholarship planning, and early entrepreneurship skills—preparing over 1,200 learners and educators for future readiness.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic7.1e05b4cc.jpg',
              caption: 'Youth financial literacy and educator workshop session.'
            },
            {
              src: '/_next/static/media/pic5.9509c23c.jpg',
              caption: 'Interactive Q&A with teachers and student participants.'
            }
          ]
        },
        {
          id: 'edu-8',
          category: 'Student Support',
          title: 'Safe Return of Stranded Students & Constituency Summer Camp',
          publishedAt: NOW - 220 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'During the February 2022 crisis in Ukraine, Kunal Tilak’s office established a round-the-clock helpline coordinating directly with central ministries to ensure the safe evacuation and repatriation of more than 149 stranded students back home to their families.',
            'In addition, annual 15-day Summer Camps hosted across 7 constituency venues in partnership with 14 civic organizations have enriched over 1,000 children aged 10–16 through 16 creative, scientific, and leadership activities.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic8.33ea3694.jpg',
              caption: 'Children participating in Summer Camp learning activities.'
            },
            {
              src: '/_next/static/media/slideone4.42506912.png',
              caption: '24x7 student assistance & coordination desk.'
            }
          ]
        }
      ]
    },

    health: {
      heading: 'Health',
      heroIntro: 'Guided by a vision of accessible and affordable healthcare for every household in Kasba Peth, Pune, Kunal Tilak has spearheaded Jan Aushadhi Kendra expansion, free dialysis facilities, preventive screening drives, and emergency medical support programs.',
      items: [
        {
          id: 'hlt-1',
          category: 'Affordable Medicines',
          title: '112 Jan Aushadhi Kendras — Generic Medicines at 70–90% Lower Cost',
          publishedAt: NOW - 6 * HOUR_MS,
          relativeLabel: 'Recently',
          paragraphs: [
            'Expanding affordable healthcare starts with making everyday medicines accessible to working families and senior citizens. From just 14 centers in 2019, the constituency network has expanded exponentially to 112 Pradhan Mantri Bharatiya Janaushadhi Kendras (PMBJKs).',
            'These stores supply WHO-GMP certified generic medicines—including cardiac, diabetes, hypertension, pediatric, and surgical supplies—at 70% to 90% reduced prices compared to branded equivalents.',
            'Over 2 lakh citizens benefit regularly from these stores, generating cumulative household medical savings exceeding ₹7 crore across the constituency.',
            'Regular quality checks, neighborhood store mapping, and pharmacist guidance desks ensure every resident knows where to find reliable, affordable prescriptions near their home.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic3.f32ea54f.jpg',
              caption: 'Reviewing medicine stock and citizen affordability at Jan Aushadhi Kendra.'
            },
            {
              src: '/_next/static/media/namo-dialysis.4dc7c28a.jpg',
              caption: 'Public health facility expansion & community outreach.'
            }
          ]
        },
        {
          id: 'hlt-2',
          category: 'Free Critical Care',
          title: 'NaMo Dialysis Centre — Zero Billing Counter Free Haemodialysis',
          publishedAt: NOW - 2 * DAY_MS,
          relativeLabel: '2 days ago',
          paragraphs: [
            'Chronic kidney patients often face catastrophic recurring expenses of ₹2,500–₹3,500 per dialysis session multiple times every week. Under the Constituency Development Fund, the NaMo Dialysis Centre was established with no billing counter whatsoever.',
            'Equipped with modern multi-bed haemodialysis machines, RO water purification systems, and dedicated nephrology nursing staff, every procedure is provided completely free of charge to patients regardless of income paperwork.',
            'Partnering with public hospital doctors and charitable trusts, the centre also provides routine blood screening, dietary counseling, and post-dialysis medication support.'
          ],
          photos: [
            {
              src: '/_next/static/media/namo-dialysis.4dc7c28a.jpg',
              caption: 'NaMo Dialysis Centre providing completely free haemodialysis care.'
            },
            {
              src: '/_next/static/media/pic4.4ced51df.jpg',
              caption: 'Inspecting hospital wards and patient support counters.'
            }
          ]
        },
        {
          id: 'hlt-3',
          category: 'Telemedicine',
          title: 'Biggest National Teleconsultation Helpline (40,000+ Consultations)',
          publishedAt: NOW - 9 * DAY_MS,
          relativeLabel: '1 week ago',
          paragraphs: [
            'Launched to connect families swiftly with qualified physicians during peak healthcare pressure, the National Teleconsultation Helpline mobilized volunteer specialist doctors across general medicine, pediatrics, pulmonology, and mental wellness.',
            'Providing over 40,000 free remote consultations, the helpline guided families on home-care monitoring, medicine dosage, oxygen support, and hospital bed referrals without exposing patients to crowded clinics.',
            'Digital prescription follow-ups and multilingual volunteer triage operators ensured senior citizens and first-time callers received compassionate, timely medical guidance.'
          ],
          photos: []
        },
        {
          id: 'hlt-4',
          category: 'Preventive Care',
          title: 'Ward-Level Mega Health Checkup, Eye Care & Cataract Camps',
          publishedAt: NOW - 22 * DAY_MS,
          relativeLabel: 'This month',
          paragraphs: [
            'Regular weekend diagnostic camps bring free blood sugar screening, ECG checkups, blood pressure monitoring, dental checkups, and comprehensive vision testing directly into neighborhood community halls.',
            'Over 4,500 senior citizens and daily-wage workers have received free prescription spectacles and zero-cost cataract surgeries through partnerships with charitable eye hospitals.',
            'Early detection follow-up cards link patients requiring ongoing care directly to nearby primary health centers and Jan Aushadhi stores.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic1.5b8a4db1.jpg',
              caption: 'Doctors & volunteers serving residents at a ward health camp.'
            },
            {
              src: '/_next/static/media/pic6.7491cb91.jpg',
              caption: 'Vision screening and citizen wellness outreach.'
            }
          ]
        },
        {
          id: 'hlt-5',
          category: 'Nutrition & Blood Drives',
          title: 'Maternal Nutrition Kits, TB Support & Mega Blood Donation Drives',
          publishedAt: NOW - 95 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'Under the Nikshay Mitra TB elimination drive and maternal wellness outreach, nutritious food baskets containing pulses, millets, fortified grains, and supplements are delivered monthly to patients undergoing treatment.',
            'Quarterly Mega Blood Donation Camps organized with youth volunteers and government blood banks collect thousands of life-saving blood units to keep city trauma and thalassemia reserves well stocked year-round.'
          ],
          photos: []
        }
      ]
    },

    sports: {
      heading: 'Sports',
      heroIntro: 'Committed to nurturing sporting talent and active community spaces across Kasba Peth, Pune, Kunal Tilak supports grassroots tournaments, school athletics, modern turf upgrades, and athlete training scholarships for youth.',
      items: [
        {
          id: 'spt-1',
          category: 'Constituency Games',
          title: 'MP Sports Utsava — Empowering Grassroots Athletes Across Wards',
          publishedAt: NOW - 1 * DAY_MS,
          relativeLabel: '1 day ago',
          paragraphs: [
            'MP Sports Utsava unites thousands of young athletes across athletics, kabaddi, kho-kho, cricket, badminton, volleyball, chess, and wrestling on an inclusive, professionally officiated constituency stage.',
            'By providing free tournament registration, official kits, certified referees, and electronic timing equipment, talented youngsters from neighborhood grounds gain real competitive exposure without financial barriers.',
            'Scouts and district sports coaches attend the finals to mentor standout performers toward state-level camps and Khelo India trials.'
          ],
          photos: [
            {
              src: '/_next/static/media/slideone5.1a0ba9df.png',
              caption: 'MP Sports Utsava opening ceremony and youth athletes.'
            },
            {
              src: '/_next/static/media/pic8.33ea3694.jpg',
              caption: 'Student track and team sport competitions.'
            }
          ]
        },
        {
          id: 'spt-2',
          category: 'School Athletics',
          title: 'Sarkari Shaala Kreedotsava — Annual Government School Sports Meet',
          publishedAt: NOW - 6 * DAY_MS,
          relativeLabel: 'One week ago',
          paragraphs: [
            'Organized alongside the School Leaders’ Council, Sarkari Shaala Kreedotsava ensures students in government and municipal schools enjoy the excitement of a stadium-grade annual sports festival.',
            'Over 40 schools participate in track sprints, relay races, tug-of-war, and traditional Indian games—giving first-time student competitors medals, sports footwear, and team jerseys.',
            'Physical education teachers collaborate before each meet to run preparatory fitness clinics for participating schools.'
          ],
          photos: [
            {
              src: '/_next/static/media/slideone6.d9d05f95.png',
              caption: 'Government school students competing in Sarkari Shaala Kreedotsava.'
            },
            {
              src: '/_next/static/media/best.f65e5294.jpg',
              caption: 'Award ceremony celebrating young school champions.'
            }
          ]
        },
        {
          id: 'spt-3',
          category: 'Sports Infrastructure',
          title: 'Upgrading Neighborhood Playgrounds, Open Gyms & Floodlit Courts',
          publishedAt: NOW - 19 * DAY_MS,
          relativeLabel: 'This month',
          paragraphs: [
            'Safe, accessible community grounds are essential for a healthy city. Under local area development allocations, neighborhood maidans have been upgraded with leveled running tracks, LED floodlighting for evening play, and weatherproof open-air fitness equipment.',
            'Dedicated synthetic badminton and volleyball courts give youth and senior morning walkers clean, well-maintained recreational spaces right inside residential wards.'
          ],
          photos: []
        },
        {
          id: 'spt-4',
          category: 'Athlete Support',
          title: 'Sports Kit Grants & Nutrition Support for District-Level Youth',
          publishedAt: NOW - 65 * DAY_MS,
          relativeLabel: '2 months ago',
          paragraphs: [
            'Promising student athletes representing the district in track, wrestling, swimming, and martial arts receive targeted equipment stipends for spikes, racquets, training gear, and travel expenses.',
            'Sports nutrition sessions help young players and their parents balance academics with disciplined athletic recovery.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic5.9509c23c.jpg',
              caption: 'Encouraging young district sports achievers.'
            }
          ]
        },
        {
          id: 'spt-5',
          category: 'Community Fitness',
          title: 'International Yoga Day & Fit India Sunday Morning Walks',
          publishedAt: NOW - 150 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'Weekly morning yoga workshops and Fit India neighborhood walks bring together students, families, and senior citizens across local parks to cultivate preventive wellness and active urban lifestyles.'
          ],
          photos: []
        }
      ]
    },

    leadership: {
      heading: 'Leadership',
      heroIntro: 'Through initiatives like Youth Can Lead and neighborhood civic forums, Kunal Tilak empowers young citizens with hands-on exposure to democratic governance, public policy formulation, and community problem-solving.',
      items: [
        {
          id: 'ldr-1',
          category: 'Youth Governance',
          title: 'Youth Can Lead — 8-Week Civic & Policy Fellowship',
          publishedAt: NOW - 12 * HOUR_MS,
          relativeLabel: 'Recently',
          paragraphs: [
            'Designed to bridge the gap between idealistic students and hands-on public administration, the Youth Can Lead fellowship immerses college and senior-school participants in real constituency governance over an 8-week curriculum.',
            'Fellows work alongside urban planners, municipal engineers, healthcare coordinators, and parliamentary researchers to audit public services and draft actionable civic white papers.',
            'Over 300 fellows have graduated from the program, many going on to lead student councils, social enterprises, and civic-tech initiatives.'
          ],
          photos: [
            {
              src: '/_next/static/media/youth-can-lead.2458f56b.jpg',
              caption: 'Youth Can Lead fellows engaging in grassroots policy workshops.'
            },
            {
              src: '/_next/static/media/slideone1.703831d3.png',
              caption: 'Cohort presentation and civic leadership dialogue.'
            }
          ]
        },
        {
          id: 'ldr-2',
          category: 'National Youth Wing',
          title: 'Youngest National President of BJYM & 1,50,000 km Youth Outreach',
          publishedAt: NOW - 4 * DAY_MS,
          relativeLabel: '4 days ago',
          paragraphs: [
            'Serving as the youngest National President of the Bharatiya Janata Yuva Morcha (BJYM), Kunal Tilak has traveled over 1,50,000 km across 21 states to mentor young organizers, students, and first-time voters.',
            'Under his leadership, structured grassroots campaigns connected millions of young Indians with national development priorities, entrepreneurship schemes, and civic volunteering.'
          ],
          photos: [
            {
              src: '/_next/static/media/bjymTS.d44621e8.png',
              caption: 'Engaging youth volunteers and state chapters nationwide.'
            },
            {
              src: '/_next/static/media/slideone7.71dbd690.png',
              caption: 'Addressing young leaders on nation building and governance.'
            }
          ]
        },
        {
          id: 'ldr-3',
          category: 'Cadre Training',
          title: 'Karyakarta Training Modules & BJYM Vidhya Kamal App',
          publishedAt: NOW - 16 * DAY_MS,
          relativeLabel: 'This month',
          paragraphs: [
            'Building institutionally grounded young leaders requires continuous education. As the first National President to launch a standardized digital training module via the Vidhya Kamal App, Kunal Tilak enabled tens of thousands of karyakartas to study constitutional history, public policy, and grassroots service delivery.',
            'District-level leadership bootcamps pair theoretical sessions with hands-on community problem solving.'
          ],
          photos: []
        },
        {
          id: 'ldr-4',
          category: 'Student Councils',
          title: 'School Leaders’ Council — Empowering Next-Gen Civic Voices',
          publishedAt: NOW - 45 * DAY_MS,
          relativeLabel: '1 month ago',
          paragraphs: [
            'Representing 40+ top constituency schools, the School Leaders’ Council trains young prefects and student captains in consensus building, environmental stewardship, and peer welfare coordination.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic2.5a946e85.jpg',
              caption: 'Student council captains collaborating on quarterly civic drives.'
            }
          ]
        },
        {
          id: 'ldr-5',
          category: 'Legal & Civic Advocacy',
          title: 'Standing Up for Pro-India Voices & Public Accountability',
          publishedAt: NOW - 140 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'Drawing on his background as a practicing advocate and founding partner of Trust Law, Kunal Tilak has championed free-speech accountability, legal aid for citizens facing unfair targeting, and transparent governance mechanisms.'
          ],
          photos: []
        }
      ]
    },

    politics: {
      heading: 'Politics',
      heroIntro: 'Rooted in transparent public service and constituent-first representation, Kunal Tilak bridges grassroots feedback with legislative action, urban infrastructure delivery, and responsive ward-level grievance redressal.',
      items: [
        {
          id: 'pol-1',
          category: 'Parliamentary Performance',
          title: 'Best Debutant Parliamentarian — 347 Questions & 32 Debates',
          publishedAt: NOW - 8 * HOUR_MS,
          relativeLabel: 'Recently',
          paragraphs: [
            'Recognized with the Lokmat "Best Debutant Parliamentarian of the Year" award, Kunal Tilak has consistently used the floor of Parliament to champion urban mobility, student welfare, healthcare access, and digital innovation.',
            'With 347 parliamentary questions raised and active participation in 32 key legislative debates—maintained alongside high attendance—every session translates citizen feedback from ward meetings into national policy action.',
            'Private Member inputs and standing committee interventions have helped accelerate funding for urban rail, generic pharmacies, and youth startup ecosystems.'
          ],
          photos: [
            {
              src: '/_next/static/media/slideone8.2150898b.png',
              caption: 'Representing constituency priorities in legislative forums.'
            },
            {
              src: '/_next/static/media/slideone2.92da1120.png',
              caption: 'Public policy discussion and citizen engagement.'
            }
          ]
        },
        {
          id: 'pol-2',
          category: 'Urban Infrastructure Advocacy',
          title: 'Fast-Tracking Suburban Rail & Metro Phase 2A, 2B & Phase 3',
          publishedAt: NOW - 3 * DAY_MS,
          relativeLabel: '3 days ago',
          paragraphs: [
            'Through persistent coordination with Central Ministries and technical task forces, approvals were expedited for the long-pending Suburban Rail network delayed for over four decades.',
            'Work on Metro Phases 2A and 2B—serving approximately 7.5 lakh daily commuters—and central clearances for Phase 3 along the Outer Ring Road represent a generational leap in urban public transport.'
          ],
          photos: [
            {
              src: '/_next/static/media/keyHighLights1.56ca94e0.png',
              caption: 'Advancing urban mobility and modern transit infrastructure.'
            }
          ]
        },
        {
          id: 'pol-3',
          category: 'National Pride',
          title: 'Tiranga Yatra at Lal Chowk, Srinagar',
          publishedAt: NOW - 14 * DAY_MS,
          relativeLabel: '2 weeks ago',
          paragraphs: [
            'Leading young patriots from across every corner of India, BJYM hoisted the National Tricolour at Lal Chowk in Srinagar—reaffirming national unity, peace, and youth confidence in a resurgent Bharat.',
            'The campaign resonated deeply with young citizens, celebrating constitutional integration and civic harmony.'
          ],
          photos: [
            {
              src: '/_next/static/media/slideone4.42506912.png',
              caption: 'Youth march and Tiranga celebration.'
            }
          ]
        },
        {
          id: 'pol-4',
          category: 'Citizen Connect',
          title: 'Janata Darbar & 24x7 Constituency Grievance Redressal Desk',
          publishedAt: NOW - 55 * DAY_MS,
          relativeLabel: '2 months ago',
          paragraphs: [
            'Weekly open-door citizen interaction sessions and digital grievance tracking ensure municipal drainage, streetlight repairs, ration cards, and senior-citizen pension issues are resolved with clear timelines and accountability.'
          ],
          photos: []
        },
        {
          id: 'pol-5',
          category: 'Mandate & Trust',
          title: 'Historic Mandate of 3.31 Lakh Votes & People-First Governance',
          publishedAt: NOW - 180 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'Elected with an unprecedented winning margin of 3.31 Lakh votes, the mandate reflects a shared vision combining civilizational roots, modern urban planning, and transparent service delivery for every neighborhood.'
          ],
          photos: []
        }
      ]
    },

    initiatives: {
      heading: 'Initiatives',
      heroIntro: 'Bringing together citizen welfare, housing, digital public services, women-led enterprise, and urban sustainability, these flagship initiatives drive inclusive and measurable development across Kasba Peth, Pune.',
      items: [
        {
          id: 'ini-1',
          category: 'Housing & Citizens',
          title: 'Completion of Mantri Serenity Project (3,000+ Families Got Homes)',
          publishedAt: NOW - 5 * HOUR_MS,
          relativeLabel: 'Recently',
          paragraphs: [
            'Stalled since 2020 due to acute funding hurdles, the Mantri Serenity residential project left over 3,000 middle-class homebuyer families waiting anxiously while paying both rent and EMIs.',
            'Through proactive intervention with the Government of India’s SWAMIH Special Window Investment Fund, the project secured last-mile rescue financing—becoming the country’s first residential project completed under the scheme.',
            'In December 2022, over 3,000 families formally received Occupation Certificates and moved into their long-awaited homes.'
          ],
          photos: [
            {
              src: '/_next/static/media/mantri-serenity.77390ddf.jpg',
              caption: 'Mantri Serenity residential project completed via SWAMIH Fund.'
            },
            {
              src: '/_next/static/media/pic6.7491cb91.jpg',
              caption: 'Homebuyer interaction and civic resolution meet.'
            }
          ]
        },
        {
          id: 'ini-2',
          category: 'Inclusivity',
          title: 'Creating Accessible Public Places — 100+ Wheelchair Ramps Installed',
          publishedAt: NOW - 3 * DAY_MS,
          relativeLabel: '3 days ago',
          paragraphs: [
            'In a collaborative partnership with NGO RampMyCity and delivery partners, wheelchair ramps were constructed at more than 100 clinics, pharmacies, banks, temples, and neighborhood shops across the constituency.',
            'By removing physical step barriers, senior citizens and persons with disabilities gained dignified, independent access to essential everyday neighborhood services.'
          ],
          photos: [
            {
              src: '/_next/static/media/creating-accessible-public-places.2e160279.jpg',
              caption: 'Accessible public ramps built for senior citizens and persons with disabilities.'
            }
          ]
        },
        {
          id: 'ini-3',
          category: 'Urban Housing',
          title: 'Pradhan Mantri Awas Yojana — 1.90 Lakh Affordable Urban Homes',
          publishedAt: NOW - 11 * DAY_MS,
          relativeLabel: '1 week ago',
          paragraphs: [
            'Regular project review meetings have accelerated affordable urban housing delivery under Pradhan Mantri Awas Yojana (PMAY), supporting 1,90,646 homes with over ₹3,239 crore in public investment.',
            'Dedicated citizen facilitation kiosks assist first-time homebuyers with documentation, interest subsidy tracking, and bank coordination.'
          ],
          photos: []
        },
        {
          id: 'ini-4',
          category: 'Environment & Water',
          title: 'Lake Rejuvenation, Rainwater Harvesting & 25,000 Urban Saplings',
          publishedAt: NOW - 35 * DAY_MS,
          relativeLabel: '1 month ago',
          paragraphs: [
            'Working with resident welfare associations and environmental volunteers, neighborhood parks and lakes are undergoing silt-clearing, bund strengthening, and rainwater recharge pit installation.',
            'Over 25,000 native saplings have been planted and geo-tagged across avenues, schools, and temple precincts to expand urban shade and groundwater replenishment.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic1.5b8a4db1.jpg',
              caption: 'Community tree-planting and neighborhood greening drive.'
            }
          ]
        },
        {
          id: 'ini-5',
          category: 'Digital Citizen Seva',
          title: 'Ward Digital Seva Kendras for Senior Pensions & Ration Services',
          publishedAt: NOW - 110 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'Mobile and ward-level citizen facilitation camps bring Ayushman Bharat health cards, e-Shram registration, senior citizen IDs, and banking KYC support right to neighborhood doorsteps—saving citizens repeated trips to government offices.'
          ],
          photos: []
        }
      ]
    },

    constituency: {
      heading: 'Constituency Initiatives',
      verticalLabel: 'CONSTITUENCY',
      docTitle: 'Constituency Initiatives | Kunal Tilak',
      heroIntro: 'Grounded in daily grassroots listening across Kasba Peth, Pune, Kunal Tilak’s Constituency Initiatives tackle core neighborhood priorities—from flood-resilient stormwater drains and equitable drinking water to barrier-free accessibility, heritage conservation, completed homes, and youth employment.',
      items: [
        {
          id: 'con-1',
          category: 'Housing & Urban Renewal',
          title: 'Stalled Housing Resolution & Homebuyer Protection Across Kasba Peth',
          publishedAt: NOW - 4 * HOUR_MS,
          relativeLabel: 'Recently',
          paragraphs: [
            'Across Pune’s core residential belts and emerging apartment clusters, thousands of middle-class families faced acute stress from delayed redevelopment projects and stalled Occupation Certificates while paying both monthly EMIs and rent.',
            'Building on the landmark rescue model demonstrated with the SWAMIH Special Window Investment Fund—which enabled 3,000+ families at Mantri Serenity to finally move into their homes—dedicated constituency facilitation desks now assist cooperative housing societies and wada residents with redevelopment legal clarity.',
            'Weekly housing clinics coordinate directly with civic engineers, MahaRERA helpdesks, and financial institutions to resolve utility NOCs, structural audit approvals, and society conveyance deeds in a time-bound manner.',
            'Senior citizens and long-time tenants in heritage wadas receive dedicated counselling on fair rehabilitation entitlements so urban renewal strengthens neighborhood fabric without displacing legacy families.'
          ],
          photos: [
            {
              src: '/_next/static/media/mantri-serenity.77390ddf.jpg',
              caption: 'Homebuyer resolution and residential project completion support for middle-class families.'
            },
            {
              src: '/_next/static/media/pic6.7491cb91.jpg',
              caption: 'Interactive housing society consultations and citizen grievance redressal meets.'
            }
          ]
        },
        {
          id: 'con-2',
          category: 'Barrier-Free Access',
          title: '100+ Accessible Public Ramps & Senior-Friendly Streets',
          publishedAt: NOW - 3 * DAY_MS,
          relativeLabel: '3 days ago',
          paragraphs: [
            'Inclusivity begins with everyday neighborhood mobility. In partnership with NGO RampMyCity, civic accessibility volunteers, and local traders, over 100 permanent wheelchair ramps and safe handrails have been built at pharmacies, banks, temples, post offices, and community clinics.',
            'Focus corridors across Shaniwar Peth, Sadashiv Peth, Narayan Peth, and Kasba Peth were audited alongside senior citizens and persons with disabilities to identify high curbs, broken footpath ramps, and narrow pedestrian bottlenecks.',
            'Alongside physical ramps, neighborhood diagnostic centres and public reading rooms were retrofitted with slip-resistant tiles and seating resting points for elderly residents.',
            'The initiative continues with ongoing quarterly neighborhood audits so public spaces across Kasba Peth remain dignified and independently navigable for every citizen.'
          ],
          photos: [
            {
              src: '/_next/static/media/creating-accessible-public-places.2e160279.jpg',
              caption: 'Universal wheelchair ramps installed across neighborhood clinics, banks, and public spaces.'
            },
            {
              src: '/_next/static/media/pic4.4ced51df.jpg',
              caption: 'Community engagement for barrier-free, senior-friendly footpaths and civic centres.'
            }
          ]
        },
        {
          id: 'con-3',
          category: 'Monsoon Resilience & Water',
          title: 'Stormwater Drainage Upgrades, Mutha Riverfront Care & Clean Water Lines',
          publishedAt: NOW - 8 * DAY_MS,
          relativeLabel: '1 week ago',
          paragraphs: [
            'Dense historic lanes in central Pune have historically been vulnerable to intense monsoon cloudbursts and choked legacy stormwater lines. Through systematic pre-monsoon mapping with local engineers and resident associations, critical waterlogging blackspots were prioritized for box-culvert upgrades and silt-trap retrofits.',
            'Clean drinking water pressure balancing across tail-end peth lanes has been strengthened by replacing corroded cast-iron feeder pipes, arresting contamination complaints and eliminating low-pressure summer supply gaps.',
            'Complementing underground network repairs, community rainwater harvesting recharge pits and rooftop collection systems were facilitated across residential societies and municipal schools.',
            'Citizen volunteer drives along the Mutha river ghats combine ecological cleanups, native sapling maintenance, and awareness campaigns to protect Pune’s urban watershed.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic1.5b8a4db1.jpg',
              caption: 'Urban greening, rainwater recharge, and constituency watershed conservation drives.'
            },
            {
              src: '/_next/static/media/pic5.9509c23c.jpg',
              caption: 'On-ground inspection and coordination with local civic volunteers and ward engineers.'
            }
          ]
        },
        {
          id: 'con-4',
          category: 'Heritage & Culture',
          title: 'Preserving Kasba Peth’s Historic Peths, Temples & Artisan Corridors',
          publishedAt: NOW - 16 * DAY_MS,
          relativeLabel: '2 weeks ago',
          paragraphs: [
            'Kasba Peth is the cultural heartbeat of Pune—home to Kasba Ganpati, Lal Mahal precincts, centuries-old wadas, traditional brassware craftsmen, and vibrant Ganeshotsav mandals.',
            'Constituency heritage walks, bilingual historical wayfinding plaques, and warm architectural facade lighting have been championed to showcase Maratha history while upgrading underground cabling and pedestrian safety around sacred temple approaches.',
            'Dedicated festive coordination task forces work months ahead of Ganeshotsav and Palkhi processions to arrange medical booths, drinking water kiosks, women’s hygiene units, and smooth emergency lanes for lakhs of visiting devotees.',
            'Local artisan clusters—including potters, weavers, and traditional musical instrument makers—receive market-linkage melas and digital payment onboarding.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic2.5a946e85.jpg',
              caption: 'Community celebrations and heritage preservation across Kasba Peth’s cultural corridors.'
            },
            {
              src: '/_next/static/media/pic7.1e05b4cc.jpg',
              caption: 'Interactive public gatherings celebrating local traditions and civic participation.'
            }
          ]
        },
        {
          id: 'con-5',
          category: 'Safety & Lighting',
          title: 'Dark-Spot Elimination, Smart LED Bylanes & Ward CCTV Grid',
          publishedAt: NOW - 32 * DAY_MS,
          relativeLabel: '1 month ago',
          paragraphs: [
            'Women’s safety, student commuting after coaching hours, and secure evening walks for senior citizens are top constituency priorities across Kasba Peth’s educational hub.',
            'Working alongside resident groups, college hostels, and beat police officers, poorly lit alleys, railway underpasses, and garden perimeters were mapped and fitted with high-efficiency smart LED fixtures.',
            'Strategic junctions near markets, coaching centres, and bus stops have been integrated into a collaborative CCTV surveillance network with society-facing perimeter cameras to deter chain snatching and traffic violations.',
            'Periodic joint safety reviews with Damini squads ensure rapid response and visible neighborhood reassurance.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic3.f32ea54f.jpg',
              caption: 'Public safety review and community policing coordination across constituency wards.'
            },
            {
              src: '/_next/static/media/pic8.33ea3694.jpg',
              caption: 'Direct interaction with residents and students on safer neighborhood streets.'
            }
          ]
        },
        {
          id: 'con-6',
          category: 'Youth & Livelihoods',
          title: 'Kasba Rojgar Mela, Skill Labs & Women Self-Help Bazaars',
          publishedAt: NOW - 60 * DAY_MS,
          relativeLabel: '2 months ago',
          paragraphs: [
            'Connecting Kasba Peth’s educated youth and skilled technicians with dignified local careers sits at the centre of constituency outreach. Periodic Rojgar Melas bring over 60 IT, manufacturing, banking, hospitality, and healthcare recruiters directly to neighborhood venues.',
            'Pre-fair resume workshops, mock interviews, and AI/digital productivity bootcamps prepare first-generation graduates and ITI certificate holders to succeed on interview day.',
            'For micro-entrepreneurs and street vendors, dedicated PM SVANidhi and Mudra Yojana documentation camps enable collateral-free working capital directly through partner banks.',
            'Women’s Bachat Gats receive curated festival exhibition stalls, FSSAI packaging guidance, and ONDC digital storefront training so home-based enterprises scale sustainably.'
          ],
          photos: [
            {
              src: '/_next/static/media/youth-can-lead.2458f56b.jpg',
              caption: 'Youth leadership, career readiness, and constituency employment dialogues.'
            },
            {
              src: '/_next/static/media/best.f65e5294.jpg',
              caption: 'Skill development and young entrepreneur empowerment across Pune.'
            }
          ]
        },
        {
          id: 'con-7',
          category: 'Citizen Seva Kendras',
          title: 'Doorstep Jan Sampark Camps & Instant Scheme Facilitation',
          publishedAt: NOW - 95 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'Navigating paperwork for senior citizen certificates, Ayushman Bharat health cards, e-Shram cards, widow pensions, or ration card updates should never require repeated visits to distant offices.',
            'Through rotating neighborhood Jan Sampark Seva Kendras held in community halls and temple courtyards across Kasba Peth, trained volunteers verify documents, scan forms, and track application status to final delivery.',
            'Over 8,500 residents have benefited from on-the-spot Aadhaar updates, Sukanya Samriddhi account openings, and health screening referrals during weekend camps.'
          ],
          photos: [
            {
              src: '/_next/static/media/namo-dialysis.4dc7c28a.jpg',
              caption: 'Healthcare and citizen welfare camps bringing essential services to neighborhood doorsteps.'
            },
            {
              src: '/_next/static/media/model-government-school.0512ceaa.jpg',
              caption: 'Constituency educational and civic documentation outreach clinics.'
            }
          ]
        }
      ]
    },

    corporation: {
      heading: 'Corporation Initiatives',
      verticalLabel: 'CORPORATION',
      docTitle: 'Corporation Initiatives | Kunal Tilak',
      heroIntro: 'Inside the Pune Municipal Corporation (PMC), Kunal Tilak champions participatory ward budgeting, accountable civic engineering, zero-waste sanitation, stronger municipal dispensaries and schools, and seamless urban mobility for a cleaner, future-ready Pune.',
      items: [
        {
          id: 'corp-1',
          category: 'PMC Budget & Transparency',
          title: 'Participatory Ward Budgeting & Open Civic Work Dashboards',
          publishedAt: NOW - 6 * HOUR_MS,
          relativeLabel: 'Recently',
          paragraphs: [
            'Municipal budgets deliver maximum value when neighborhood priorities drive capital allocation rather than top-down assumptions. Ahead of every Pune Municipal Corporation (PMC) budget cycle, structured stakeholder roundtables are held with resident welfare associations, shopkeepers, doctors, and civic engineers.',
            'Ward-level citizen demands—covering footpath continuity, storm drains, garden upkeep, and senior citizen centres—are compiled into transparent priority matrices tabled for budget standing committee consideration.',
            'Rigorous monitoring of road-reinstatement quality clauses prevents repeated digging by utility agencies, protecting taxpayer funds through mandatory coordination windows before new resurfacing.',
            'Digital work-progress boards and geotagged photo audits help citizens verify contractor timelines and quality benchmarks in their own lanes.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic6.7491cb91.jpg',
              caption: 'Pre-budget citizen consultations and ward-level municipal priority planning.'
            },
            {
              src: '/_next/static/media/best.f65e5294.jpg',
              caption: 'Reviewing urban governance benchmarks and capital works accountability.'
            }
          ]
        },
        {
          id: 'corp-2',
          category: 'Zero-Waste & Swachh Pune',
          title: 'Source Segregation, Decentralised Composting & Chronicle Feeder Cleanup',
          publishedAt: NOW - 5 * DAY_MS,
          relativeLabel: '5 days ago',
          paragraphs: [
            'To keep Pune among India’s cleanest metropolitan cities, Corporation-level interventions focus on eliminating open chronic garbage feeder points through strict scheduled door-to-door Swachh collection vans.',
            'Housing societies and commercial complexes are supported with technical guidance and tax-rebate awareness for on-site wet-waste composting, Leaf Litter pits in municipal gardens, and dry-waste Material Recovery Facilities.',
            'Commercial spines such as Laxmi Road, Bajirao Road, and Kumthekar Road benefit from night-time mechanised sweeping and separate dry-recyclable collection bins for shopkeepers.',
            'Special health check-ups, reflective safety kits, and protective gear distribution drives ensure dignity and workplace safety for Safai Karmacharis who keep the city spotless.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic1.5b8a4db1.jpg',
              caption: 'Clean, green zero-waste ward initiatives and community composting drives.'
            },
            {
              src: '/_next/static/media/pic4.4ced51df.jpg',
              caption: 'Engaging residents and Safai warriors in Swachh Survekshan campaigns.'
            }
          ]
        },
        {
          id: 'corp-3',
          category: 'PMC Public Health & Clinics',
          title: 'Modernising Municipal Dispensaries, Evening OPDs & Generic Pharmacies',
          publishedAt: NOW - 13 * DAY_MS,
          relativeLabel: '2 weeks ago',
          paragraphs: [
            'Accessible primary healthcare reduces catastrophic out-of-pocket medical spending for working families. Corporation advocacy focuses on upgrading PMC dispensaries and maternity homes with modern diagnostic equipment, automated blood-test panels, and digital patient queues.',
            'Extended evening OPD timings help daily-wage earners, domestic workers, and students consult doctors after work without losing a day’s income.',
            'Working alongside Janaushadhi Kendra networks and municipal pharmacies, essential diabetes, cardiac, and pediatric medicines are stocked reliably at affordable generic prices.',
            'Rapid ward-level fogging, larvicide spraying, and clean-water chlorination drives ahead of monsoon spikes help curb dengue and seasonal vector-borne illnesses across dense core wards.'
          ],
          photos: [
            {
              src: '/_next/static/media/namo-dialysis.4dc7c28a.jpg',
              caption: 'Strengthening municipal diagnostics, affordable medicines, and ward health centres.'
            },
            {
              src: '/_next/static/media/pic5.9509c23c.jpg',
              caption: 'Inspection of community health preparedness and patient welfare services.'
            }
          ]
        },
        {
          id: 'corp-4',
          category: 'PMC Schools & Smart Classrooms',
          title: 'Upgrading Municipal Schools with Smart Classrooms & STEM Labs',
          publishedAt: NOW - 21 * DAY_MS,
          relativeLabel: '3 weeks ago',
          paragraphs: [
            'Children studying in Pune Municipal Corporation schools deserve the exact same digital tools and learning atmosphere as leading private institutions. Under school infrastructure modernization pushes, municipal classrooms are being equipped with interactive smart boards, audio-visual Marathi/English/Mathematics modules, and clean library corners.',
            'Comprehensive physical audits target clean separate sanitation blocks for girls, filtered drinking water RO stations, safe playground surfacing, and ergonomic benches.',
            'Teacher capacity-building workshops aligned with the National Education Policy equip municipal educators with activity-based pedagogy and early reading diagnostics.',
            'Annual inter-school science exhibitions and kreeda mahotsavs encourage holistic confidence, sports talent, and healthy peer competition across wards.'
          ],
          photos: [
            {
              src: '/_next/static/media/model-government-school.0512ceaa.jpg',
              caption: 'Smart classroom upgrades and modern learning infrastructure in municipal schools.'
            },
            {
              src: '/_next/static/media/youth-can-lead.2458f56b.jpg',
              caption: 'Student leadership, debates, and STEM learning initiatives.'
            }
          ]
        },
        {
          id: 'corp-5',
          category: 'Traffic & Urban Mobility',
          title: 'Metro Last-Mile e-Bus Feeders, Pedestrian Plazas & Organized Parking',
          publishedAt: NOW - 34 * DAY_MS,
          relativeLabel: '1 month ago',
          paragraphs: [
            'Core Pune streets experience heavy congestion during peak commercial hours. Through coordinated municipal traffic engineering proposals, key intersections near Mandai, Budhwar Peth, and Shivaji Road are being streamlined with clear signal synchronization, junction redesigns, and dedicated pedestrian refuge islands.',
            'As Pune Metro ridership grows around Kasba and Civil Court stations, last-mile PMPML electric mini-bus loops and shaded cycle/e-bike docks make public transit genuinely convenient from door to office.',
            'Multi-level automated parking planning and demarcated Pay-and-Park pockets help pull haphazard roadside parking off narrow arteries, restoring lane width and emergency vehicle access.',
            'Encroachment-free footpaths paired with designated, hygienic hawker vending zones protect both small vendors’ livelihoods and senior citizens’ right to safe walking.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic2.5a946e85.jpg',
              caption: 'Coordinated urban mobility, metro feeder integration, and cleaner pedestrian streets.'
            },
            {
              src: '/_next/static/media/creating-accessible-public-places.2e160279.jpg',
              caption: 'Barrier-free footpaths and pedestrian safety upgrades in core Pune.'
            }
          ]
        },
        {
          id: 'corp-6',
          category: '24x7 Water & STP Reforms',
          title: 'Equitable Water Metering, Leak Reduction & River Pollution Control',
          publishedAt: NOW - 58 * DAY_MS,
          relativeLabel: '2 months ago',
          paragraphs: [
            'Ensuring reliable, contamination-free drinking water across both elevated and tail-end neighborhoods requires disciplined municipal hydraulic management. Active oversight of Pune’s 24x7 equitable water supply project prioritizes district-metered area completion and rapid restoration of dug roads once new distribution lines are tested.',
            'Bulk flow sensors and acoustic leak-detection teams drastically lower non-revenue water losses so treated water reaches households rather than seeping underground.',
            'Equally vital is protecting Mutha river ecology by accelerating missing sewer interceptor links and monitoring existing Sewage Treatment Plants (STPs) so untreated domestic sewage never enters natural nallahs.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic3.f32ea54f.jpg',
              caption: 'Reviewing municipal water network balancing and river conservation works.'
            },
            {
              src: '/_next/static/media/mantri-serenity.77390ddf.jpg',
              caption: 'Sustainable residential water infrastructure and utility planning.'
            }
          ]
        },
        {
          id: 'corp-7',
          category: 'E-Governance & Civic Rights',
          title: 'Time-Bound PMC Care SLAs & Transparent Property Tax Relief',
          publishedAt: NOW - 92 * DAY_MS,
          relativeLabel: 'This year',
          paragraphs: [
            'A responsive municipal corporation answers citizens in days, not months. By championing strict service-level escalation inside the PMC Care grievance portal, complaints regarding potholes, fallen tree branches, choked drainage chambers, and defunct streetlights are tracked against transparent closure timelines.',
            'Continuous representations advocate fair property tax assessment policies, 40% self-occupied residential rebate clarity, and streamlined online mutation/transfer workflows without middlemen.',
            'Citizen-friendly e-governance portals for trade licenses, marriage certificates, and building occupancy approvals cut red tape and boost ease of living for every Punekar.'
          ],
          photos: [
            {
              src: '/_next/static/media/pic7.1e05b4cc.jpg',
              caption: 'Digital citizen grievance redressal and responsive municipal governance.'
            },
            {
              src: '/_next/static/media/pic8.33ea3694.jpg',
              caption: 'Citizen charter feedback sessions and transparent civic administration.'
            }
          ]
        }
      ]
    },

    blogs: {
      heading: 'Blogs & Articles',
      verticalLabel: 'BLOGS',
      docTitle: 'Blogs & Articles | Kunal Tilak',
      heroIntro: 'Explore thoughtful articles, grassroots field notes, policy perspectives, and timely updates from the Office of Kunal Tilak across Kasba Peth and Pune. Covering citizen welfare, youth leadership, education, healthcare, urban infrastructure, and transparent municipal governance, these stories document community-driven action and ongoing public initiatives.',
      items: []
    }
  };

  var ALL_CATEGORIES = [
    { key: 'education', label: 'Education', href: '/initiatives/education' },
    { key: 'health', label: 'Health', href: '/initiatives/health' },
    { key: 'sports', label: 'Sports', href: '/initiatives/sports' },
    { key: 'leadership', label: 'Leadership', href: '/initiatives/leadership' },
    { key: 'politics', label: 'Politics', href: '/initiatives/politics' },
    { key: 'initiatives', label: 'Initiatives', href: '/initiatives/initiative' }
  ];

  var STANDALONE_CATEGORIES = [
    { key: 'constituency', label: 'Constituency Initiatives', href: '/constituency-projects/' },
    { key: 'corporation', label: 'Corporation Initiatives', href: '/policy-and-parliamentary-work/' }
  ];

  function getOtherCategories() {
    var data = latestCmsData || (window.uiRenderers && window.uiRenderers.state && window.uiRenderers.state.data);
    var pillars = data && Array.isArray(data.initiativePillars) ? data.initiativePillars : null;
    if (pillars && pillars.length) {
      var mapped = pillars
        .filter(function (p) {
          if (!p || p.active === false) return false;
          var link = (p.link || '').toLowerCase().replace(/\/+$/, '').replace(/\/index\.html$/, '');
          if (link && link === rawPath) return false;
          var linkSlug = link.indexOf('/initiatives/') === 0 ? slugifyCategory(link.slice('/initiatives/'.length)) : '';
          if (linkSlug && linkSlug === activeCategoryKey) return false;
          var mappedKey = ROUTE_MAP[link];
          if (mappedKey) return mappedKey !== activeCategoryKey;
          var pk = normalizeCmsSector(p.key || '');
          if (pk && pk === activeCategoryKey) return false;
          var titleSlug = slugifyCategory(p.title || '');
          var titleKey = (p.title || '').trim().toLowerCase();
          return titleKey !== activeCategoryKey && titleSlug !== activeCategoryKey && !(activeCategoryKey === 'initiatives' && titleKey === 'initiative');
        })
        .map(function (p) {
          var link = (p.link || '').toLowerCase().replace(/\/+$/, '').replace(/\/index\.html$/, '');
          var mappedKey = ROUTE_MAP[link];
          if (mappedKey && CATEGORY_DATA[mappedKey]) {
            return {
              label: CATEGORY_DATA[mappedKey].heading,
              href: p.link || '/initiatives/' + mappedKey
            };
          }
          var rawTitle = (p.title || '').trim();
          var label = rawTitle.toLowerCase() === 'initiative'
            ? 'Initiatives'
            : (rawTitle ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1) : 'Initiative');
          return {
            label: label,
            href: p.link || '/index.html#myBlog'
          };
        });
      if (IS_STANDALONE_SECTION) {
        STANDALONE_CATEGORIES.forEach(function (sc) {
          if (sc.key !== activeCategoryKey) {
            mapped.unshift({ label: sc.label, href: sc.href });
          }
        });
      }
      return mapped;
    }

    var fallbackList = ALL_CATEGORIES.filter(function (c) {
      return c.key !== activeCategoryKey;
    });
    if (IS_STANDALONE_SECTION) {
      STANDALONE_CATEGORIES.forEach(function (sc) {
        if (sc.key !== activeCategoryKey) {
          fallbackList.unshift({ label: sc.label, href: sc.href });
        }
      });
    }
    return fallbackList;
  }

  function getItemPhotos(item) {
    if (Array.isArray(item.photos) && item.photos.length) return item.photos;
    if (item.photo && item.photo.src) return [item.photo];
    return [];
  }

  function removeRecentlyPosted(container) {
    if (!container) return;
    var nodes = Array.prototype.slice.call(container.children);
    nodes.forEach(function (el) {
      if (el.id === 'educationShowcaseRoot') return;
      if (
        el.classList.contains('sc-jSwlEQ') ||
        el.classList.contains('bottomWrap') ||
        (el.tagName && el.tagName.toLowerCase() === 'p')
      ) {
        el.remove();
      }
    });
  }

  var isSyncingHero = false;

  function syncHeroBanner(categoryConfig) {
    if (!categoryConfig || isSyncingHero) return;
    isSyncingHero = true;
    try {
      var verticalLabel = (categoryConfig.verticalLabel || categoryConfig.heading).toUpperCase().trim();
      var featuredSpan = document.querySelector('.efEiml .featured span');
      if (featuredSpan) {
        if (featuredSpan.textContent !== verticalLabel) {
          featuredSpan.textContent = verticalLabel;
        }
        var len = verticalLabel.replace(/\s+/g, '').length;
        featuredSpan.classList.toggle('kt-vertical-ultra-short', len > 0 && len <= 6);
        featuredSpan.classList.toggle('kt-vertical-short', len >= 7 && len <= 8);
      }

      var titleLink = document.querySelector('.efEiml .content > a');
      if (titleLink && titleLink.textContent !== categoryConfig.heading) {
        titleLink.textContent = categoryConfig.heading;
      }

      var introPara = document.querySelector('.efEiml .mediaSplit p');
      if (introPara && categoryConfig.heroIntro && introPara.textContent !== categoryConfig.heroIntro) {
        introPara.textContent = categoryConfig.heroIntro;
      }

      var targetDocTitle = categoryConfig.docTitle || (categoryConfig.heading + ' | Kunal Tilak Initiatives');
      if (document.title !== targetDocTitle) {
        document.title = targetDocTitle;
      }
    } finally {
      isSyncingHero = false;
    }
  }

  function initCategoryShowcase() {
    if (!CATEGORY_DATA[activeCategoryKey]) {
      IS_DYNAMIC_CATEGORY = true;
      var fallbackHeading = titleFromSlug(activeCategoryKey);
      CATEGORY_DATA[activeCategoryKey] = {
        heading: fallbackHeading,
        verticalLabel: fallbackHeading.toUpperCase(),
        docTitle: fallbackHeading + ' | Kunal Tilak Initiatives',
        heroIntro: '',
        items: []
      };
    }
    var categoryConfig = CATEGORY_DATA[activeCategoryKey];
    syncHeroBanner(categoryConfig);

    var container = document.querySelector('.sc-jdkVqZ .container');
    if (!container) return;

    removeRecentlyPosted(container);

    if (document.getElementById('educationShowcaseRoot')) return;

    var root = document.createElement('div');
    root.id = 'educationShowcaseRoot';
    container.appendChild(root);

    var existingCmsInit = window.uiRenderers && window.uiRenderers.state && window.uiRenderers.state.data;
    var hasCmsResolved = Boolean(existingCmsInit && Array.isArray(existingCmsInit.sectorInitiatives));
    var items = IS_STANDALONE_SECTION ? (categoryConfig.items || []).slice() : [];
    var lastCmsFingerprint = '';

    var state = {
      selectedId: '',
      photoIndex: 0
    };

    var autoSlideTimer = null;
    var isCarouselPaused = false;
    var topicTransitionTimer = null;
    var carouselTurnTimer = null;

    function resolvePhotoSrc(src) {
      if (!src) return '';
      if (src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) return src;
      if ((src.startsWith('/uploads') || src.startsWith('uploads/')) && window.apiService && typeof window.apiService.getBackendOrigin === 'function') {
        var origin = window.apiService.getBackendOrigin();
        if (origin) {
          return origin + (src.startsWith('/') ? src : '/' + src);
        }
      }
      return src;
    }

    function normalizeCmsVideo(rawVideo) {
      if (!rawVideo || typeof rawVideo !== 'object') return null;
      var embedUrl = String(rawVideo.embedUrl || '').trim();
      var src = resolvePhotoSrc(String(rawVideo.src || rawVideo.url || rawVideo.videoUrl || rawVideo.videoPath || '').trim());
      if (!embedUrl && !src) return null;
      return {
        type: String(rawVideo.type || (embedUrl ? 'youtube' : 'file')).trim(),
        src: src,
        embedUrl: embedUrl,
        caption: String(rawVideo.caption || '').trim(),
        title: String(rawVideo.title || '').trim()
      };
    }

    function mapCmsSectorItem(raw) {
      var paragraphs = Array.isArray(raw.paragraphs) && raw.paragraphs.length
        ? raw.paragraphs.map(function (p) { return String(p || '').trim(); }).filter(Boolean)
        : String(raw.description || '').split(/\r?\n\s*\r?\n|\r?\n/).map(function (p) { return p.trim(); }).filter(Boolean);

      var photos = Array.isArray(raw.photos)
        ? raw.photos
            .filter(function (p) { return p && p.src; })
            .map(function (p) {
              return {
                src: resolvePhotoSrc(String(p.src).trim()),
                caption: String(p.caption || '').trim()
              };
            })
        : [];

      var rawSectorKey = normalizeCmsSector(raw.sector);
      var rawSubCat = String(raw.category || raw.issue || 'Initiative').trim();
      var sectorLabelMap = {
        education: 'Education',
        health: 'Health',
        sports: 'Sports',
        leadership: 'Leadership',
        politics: 'Politics',
        initiatives: 'Initiatives',
        constituency: 'Constituency',
        corporation: 'Corporation'
      };
      var displayCategory = rawSubCat;
      if (activeCategoryKey === 'blogs') {
        var catPrefix = sectorLabelMap[rawSectorKey] || '';
        if (catPrefix && rawSubCat && rawSubCat.toLowerCase() !== catPrefix.toLowerCase()) {
          displayCategory = catPrefix + ' \u2022 ' + rawSubCat;
        } else if (catPrefix) {
          displayCategory = catPrefix;
        }
      }

      return {
        id: String(raw.id),
        category: displayCategory,
        subtitle: String(raw.subtitle || '').trim(),
        title: String(raw.title || '').trim(),
        publishedAt: raw.publishedAt ? Number(raw.publishedAt) : NOW,
        relativeLabel: String(raw.relativeLabel || 'Recently').trim(),
        paragraphs: paragraphs,
        photos: photos,
        video: normalizeCmsVideo(raw.video)
      };
    }

    function applyCmsData(cmsData) {
      if (!cmsData || typeof cmsData !== 'object') return false;
      latestCmsData = cmsData;
      var changed = false;

      if (IS_STANDALONE_SECTION && cmsData.settings && typeof cmsData.settings === 'object') {
        var s = cmsData.settings;
        var heroUpdated = false;
        if (activeCategoryKey === 'constituency') {
          if (s.constituencyPageTitle && String(s.constituencyPageTitle).trim() !== categoryConfig.heading) {
            categoryConfig.heading = String(s.constituencyPageTitle).trim();
            categoryConfig.docTitle = categoryConfig.heading + ' | Kunal Tilak';
            heroUpdated = true;
          }
          if (s.constituencyPageSubtitle && String(s.constituencyPageSubtitle).trim() !== categoryConfig.verticalLabel) {
            categoryConfig.verticalLabel = String(s.constituencyPageSubtitle).trim().toUpperCase();
            heroUpdated = true;
          }
          if (s.constituencyIntroText && String(s.constituencyIntroText).trim() !== categoryConfig.heroIntro) {
            categoryConfig.heroIntro = String(s.constituencyIntroText).trim();
            heroUpdated = true;
          }
        } else if (activeCategoryKey === 'corporation') {
          if (s.corporationPageTitle && String(s.corporationPageTitle).trim() !== categoryConfig.heading) {
            categoryConfig.heading = String(s.corporationPageTitle).trim();
            categoryConfig.docTitle = categoryConfig.heading + ' | Kunal Tilak';
            heroUpdated = true;
          }
          if (s.corporationPageSubtitle && String(s.corporationPageSubtitle).trim() !== categoryConfig.verticalLabel) {
            categoryConfig.verticalLabel = String(s.corporationPageSubtitle).trim().toUpperCase();
            heroUpdated = true;
          }
          if (s.corporationIntroText && String(s.corporationIntroText).trim() !== categoryConfig.heroIntro) {
            categoryConfig.heroIntro = String(s.corporationIntroText).trim();
            heroUpdated = true;
          }
        } else if (activeCategoryKey === 'blogs') {
          if (s.blogPageTitle && String(s.blogPageTitle).trim() !== categoryConfig.heading) {
            categoryConfig.heading = String(s.blogPageTitle).trim();
            categoryConfig.docTitle = categoryConfig.heading + ' | Kunal Tilak';
            heroUpdated = true;
          }
          if (s.blogPageSubtitle && String(s.blogPageSubtitle).trim() !== categoryConfig.verticalLabel) {
            categoryConfig.verticalLabel = String(s.blogPageSubtitle).trim().toUpperCase();
            heroUpdated = true;
          }
          if (s.blogIntroText && String(s.blogIntroText).trim() !== categoryConfig.heroIntro) {
            categoryConfig.heroIntro = String(s.blogIntroText).trim();
            heroUpdated = true;
          }
        }
        if (heroUpdated) {
          syncHeroBanner(categoryConfig);
        }
      }

      var matchedPillarKey = activeCategoryKey;
      var matchedPillarTitleSlug = activeCategoryKey;
      if (!IS_STANDALONE_SECTION && Array.isArray(cmsData.initiativePillars)) {
        var matchedPillar = cmsData.initiativePillars.find(function (p) {
          var pk = normalizeCmsSector(p.key || '');
          var linkPath = String(p.link || '').toLowerCase().replace(/\/+$/, '').replace(/\/index\.html$/, '');
          var linkSlug = linkPath.indexOf('/initiatives/') === 0 ? slugifyCategory(linkPath.slice('/initiatives/'.length)) : '';
          var mapped = ROUTE_MAP[linkPath] || '';
          var titleSlug = slugifyCategory(p.title || '');
          var titleKey = normalizeCmsSector(p.title || '');
          return pk === activeCategoryKey || mapped === activeCategoryKey || linkSlug === activeCategoryKey || titleKey === activeCategoryKey || titleSlug === activeCategoryKey;
        });
        if (matchedPillar) {
          matchedPillarKey = normalizeCmsSector(matchedPillar.key || activeCategoryKey);
          matchedPillarTitleSlug = slugifyCategory(matchedPillar.title || activeCategoryKey);
          var heroChanged = false;
          if (IS_DYNAMIC_CATEGORY && matchedPillar.title && String(matchedPillar.title).trim() !== categoryConfig.heading) {
            categoryConfig.heading = String(matchedPillar.title).trim();
            categoryConfig.verticalLabel = categoryConfig.heading.toUpperCase();
            categoryConfig.docTitle = categoryConfig.heading + ' | Kunal Tilak Initiatives';
            heroChanged = true;
          }
          if (typeof matchedPillar.intro === 'string' && matchedPillar.intro.trim() && matchedPillar.intro.trim() !== categoryConfig.heroIntro) {
            categoryConfig.heroIntro = matchedPillar.intro.trim();
            heroChanged = true;
          }
          if (heroChanged) syncHeroBanner(categoryConfig);
        }
      }

      if (Array.isArray(cmsData.sectorInitiatives)) {
        var matchedItems;
        if (activeCategoryKey === 'blogs') {
          var blogSettings = (cmsData.settings && typeof cmsData.settings === 'object') ? cmsData.settings : {};
          if (Array.isArray(blogSettings.blogSelectedIds)) {
            var allowedSet = new Set(blogSettings.blogSelectedIds.map(function (id) { return String(id).trim(); }).filter(Boolean));
            matchedItems = cmsData.sectorInitiatives
              .filter(function (item) {
                return allowedSet.has(String(item.id));
              })
              .map(mapCmsSectorItem);
          } else {
            matchedItems = cmsData.sectorInitiatives
              .filter(function (item) {
                return normalizeCmsSector(item.sector) === 'initiatives';
              })
              .map(mapCmsSectorItem);
          }
        } else {
          matchedItems = cmsData.sectorInitiatives
            .filter(function (item) {
              var sec = normalizeCmsSector(item.sector);
              return sec === activeCategoryKey || sec === matchedPillarKey || sec === matchedPillarTitleSlug;
            })
            .map(mapCmsSectorItem);
        }

        var fingerprint = JSON.stringify(matchedItems);
        if (fingerprint !== lastCmsFingerprint) {
          lastCmsFingerprint = fingerprint;
          items = matchedItems;
          var stillExists = items.some(function (it) { return String(it.id) === String(state.selectedId); });
          if (!stillExists) {
            state.selectedId = items.length ? String(items[0].id) : '';
            state.photoIndex = 0;
          }
          changed = true;
        }
      }
      return changed;
    }

    function stopAutoSlide() {
      if (autoSlideTimer) {
        clearInterval(autoSlideTimer);
        autoSlideTimer = null;
      }
    }

    function getSelectedItem() {
      for (var i = 0; i < items.length; i++) {
        if (String(items[i].id) === String(state.selectedId)) return items[i];
      }
      return items[0] || null;
    }

    // Update ONLY the active photo inside the single-image carousel (preserving dimensions & 3D book turn!)
    function updateCarouselSlide(newIdx, explicitDir) {
      var selected = getSelectedItem();
      if (!selected) return;
      var photos = getItemPhotos(selected);
      if (!photos.length) return;

      var count = photos.length;
      var prevIdx = state.photoIndex;
      var nextIdx = ((newIdx % count) + count) % count;
      if (nextIdx === prevIdx && count > 1) return;
      state.photoIndex = nextIdx;
      var activePhoto = photos[state.photoIndex];

      var imgEl = document.getElementById('eduCarouselImg');
      var capEl = document.getElementById('eduCarouselCaption');
      var counterEl = document.getElementById('eduCarouselCounter');
      var viewport = imgEl ? imgEl.closest('.eduCarouselViewport') : null;

      var prefersReduced =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (imgEl && viewport && !prefersReduced && count > 1) {
        var dir = explicitDir || (newIdx < prevIdx ? 'prev' : 'next');
        clearTimeout(carouselTurnTimer);
        viewport.querySelectorAll('.eduCarouselLeaf:not(#eduCarouselImg)').forEach(function (n) {
          if (n.parentNode) n.parentNode.removeChild(n);
        });
        imgEl.classList.remove('eduCarouselLeaf--under', 'eduCarouselLeaf--prev');

        var outgoingClone = imgEl.cloneNode(true);
        outgoingClone.removeAttribute('id');
        outgoingClone.setAttribute('aria-hidden', 'true');

        if (!viewport.querySelector('.eduCarouselSpine')) {
          var spine = document.createElement('div');
          spine.className = 'eduCarouselSpine';
          spine.setAttribute('aria-hidden', 'true');
          viewport.appendChild(spine);
        }

        imgEl.src = activePhoto.src;
        imgEl.alt = activePhoto.caption || selected.title;

        if (dir === 'next') {
          imgEl.classList.add('eduCarouselLeaf--under');
          outgoingClone.className = 'eduSimplePhoto eduCarouselLeaf eduCarouselLeaf--next';
          viewport.appendChild(outgoingClone);
        } else {
          outgoingClone.className = 'eduSimplePhoto eduCarouselLeaf eduCarouselLeaf--under';
          viewport.insertBefore(outgoingClone, imgEl);
          void imgEl.offsetWidth;
          imgEl.classList.add('eduCarouselLeaf--prev');
        }

        carouselTurnTimer = setTimeout(function () {
          if (outgoingClone.parentNode) outgoingClone.parentNode.removeChild(outgoingClone);
          imgEl.classList.remove('eduCarouselLeaf--under', 'eduCarouselLeaf--prev');
        }, 1080);
      } else if (imgEl) {
        imgEl.src = activePhoto.src;
        imgEl.alt = activePhoto.caption || selected.title;
      }

      if (capEl) {
        capEl.textContent = activePhoto.caption || '';
      }
      if (counterEl) {
        counterEl.textContent = (state.photoIndex + 1) + ' / ' + count;
      }

      var dots = root.querySelectorAll('.eduCarouselDot');
      dots.forEach(function (dot, i) {
        if (i === state.photoIndex) dot.classList.add('active');
        else dot.classList.remove('active');
      });
    }

    function startAutoSlide() {
      stopAutoSlide();
      var selected = getSelectedItem();
      if (!selected) return;
      var photos = getItemPhotos(selected);
      if (photos.length <= 1) return;

      autoSlideTimer = setInterval(function () {
        if (!isCarouselPaused && document.body.contains(root)) {
          updateCarouselSlide(state.photoIndex + 1, 'next');
        }
      }, 4200);
    }

    function buildSelectedDetailInnerHtml(selected) {
      if (!selected) return '';
      var mediaHtml = '';
      var photos = getItemPhotos(selected);
      if (photos.length > 0) {
        var safeIdx = Math.min(state.photoIndex, photos.length - 1);
        state.photoIndex = safeIdx;
        var activePhoto = photos[safeIdx];
        var hasMulti = photos.length > 1;

        var arrowsHtml = hasMulti
          ? '<button type="button" class="eduCarouselArrow prev" data-carousel-dir="-1" aria-label="Previous image">&#8249;</button>' +
            '<button type="button" class="eduCarouselArrow next" data-carousel-dir="1" aria-label="Next image">&#8250;</button>' +
            '<span class="eduCarouselCounter" id="eduCarouselCounter">' + (safeIdx + 1) + ' / ' + photos.length + '</span>'
          : '';

        var dotsHtml = hasMulti
          ? '<div class="eduCarouselDots">' + photos.map(function (_, idx) {
              return '<button type="button" class="eduCarouselDot ' + (idx === safeIdx ? 'active' : '') + '" data-carousel-dot="' + idx + '" aria-label="Show image ' + (idx + 1) + '"></button>';
            }).join('') + '</div>'
          : '';

        mediaHtml +=
          '<div class="eduSimpleMediaWrap" id="eduMediaCarousel">' +
            '<div class="eduCarouselViewport">' +
              '<img class="eduSimplePhoto" id="eduCarouselImg" src="' + escapeHtml(activePhoto.src) + '" alt="' + escapeHtml(activePhoto.caption || selected.title) + '" />' +
              arrowsHtml +
            '</div>' +
            '<div class="eduCarouselFooter">' +
              '<div class="eduSimpleMediaCaption" id="eduCarouselCaption">' + escapeHtml(activePhoto.caption || '') + '</div>' +
              dotsHtml +
            '</div>' +
          '</div>';
      }
      if (selected.video && (selected.video.embedUrl || selected.video.src)) {
        var videoPlayerHtml = selected.video.embedUrl
          ? '<iframe src="' + escapeHtml(selected.video.embedUrl) + '" title="' + escapeHtml(selected.video.title || selected.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>'
          : '<video src="' + escapeHtml(selected.video.src) + '" controls playsinline preload="metadata"></video>';
        mediaHtml +=
          '<div class="eduSimpleMediaWrap eduVideoMediaWrap">' +
            '<div class="eduSimpleVideoWrap">' +
              videoPlayerHtml +
            '</div>' +
            (selected.video.caption ? '<div class="eduSimpleMediaCaption" style="margin-top:8px;">' + escapeHtml(selected.video.caption) + '</div>' : '') +
          '</div>';
      }

      var paragraphsHtml = (selected.paragraphs || []).map(function (p) {
        return '<p>' + escapeHtml(p) + '</p>';
      }).join('');

      var subtitleHtml = selected.subtitle
        ? '<div class="eduSimpleDetailSubtitle">' + escapeHtml(selected.subtitle) + '</div>'
        : '';

      return (
        '<div class="eduDetailHeader">' +
          '<span class="eduSimpleDetailCategory">' + escapeHtml(selected.category) + '</span>' +
          '<div class="eduSimpleDivider" style="margin-bottom:10px;"></div>' +
          '<h3 class="eduSimpleDetailHeading">' + escapeHtml(selected.title) + '</h3>' +
          subtitleHtml +
          '<div class="eduSimpleDetailMeta">' + escapeHtml(selected.relativeLabel) + ' &bull; ' + escapeHtml(formatDate(selected.publishedAt)) + '</div>' +
        '</div>' +
        '<div class="eduDetailScrollBody" id="eduDetailScrollBody">' +
          mediaHtml +
          '<div class="eduSimpleDetailBody">' + paragraphsHtml + '</div>' +
        '</div>'
      );
    }

    function render(resetDetailScroll) {
      var prevList = root.querySelector('.eduSimpleList');
      var savedListScroll = prevList ? prevList.scrollTop : 0;
      var prevBody = root.querySelector('.eduDetailScrollBody');
      var savedBodyScroll = (!resetDetailScroll && prevBody) ? prevBody.scrollTop : 0;

      var selected = getSelectedItem();
      if (selected) {
        state.selectedId = selected.id;
      }

      var leftListHtml = '';
      if (!items.length) {
        leftListHtml = '<div class="eduSimpleEmpty">' + (hasCmsResolved ? 'No topics published in this category yet.' : 'Loading topics...') + '</div>';
      } else {
        leftListHtml = items.map(function (item) {
          var isActive = selected && String(item.id) === String(selected.id);
          return (
            '<button type="button" class="eduSimpleListItem ' + (isActive ? 'active' : '') + '" data-item-id="' + escapeHtml(item.id) + '" title="' + escapeHtml(item.title) + '">' +
              '<span class="eduSimpleItemCategory">' + escapeHtml(item.category) + '</span>' +
              '<div class="eduSimpleDivider"></div>' +
              '<span class="eduSimpleItemTitle">' + escapeHtml(item.title) + '</span>' +
            '</button>'
          );
        }).join('');
      }

      var rightDetailHtml = '';
      if (!selected) {
        if (hasCmsResolved) {
          rightDetailHtml =
            '<div class="eduSimpleDetail" id="eduSimpleDetail">' +
              '<div class="eduDetailHeader">' +
                '<span class="eduSimpleDetailCategory">' + escapeHtml(categoryConfig.heading) + '</span>' +
                '<div class="eduSimpleDivider" style="margin-bottom:10px;"></div>' +
                '<h3 class="eduSimpleDetailHeading">' + escapeHtml(categoryConfig.heading) + ' Overview</h3>' +
              '</div>' +
              '<div class="eduDetailScrollBody" id="eduDetailScrollBody">' +
                '<div class="eduSimpleDetailBody">' +
                  (categoryConfig.heroIntro ? '<p>' + escapeHtml(categoryConfig.heroIntro) + '</p>' : '') +
                  '<p style="color:#64748b; font-style:italic;">Detailed stories and articles added under this category from Admin will appear here.</p>' +
                '</div>' +
              '</div>' +
            '</div>';
        } else {
          rightDetailHtml = '<div class="eduSimpleDetail"><div class="eduSimpleEmpty">Loading content...</div></div>';
        }
      } else {
        rightDetailHtml =
          '<div class="eduSimpleDetail" id="eduSimpleDetail">' +
            buildSelectedDetailInnerHtml(selected) +
          '</div>';
      }

      var otherCategoriesHtml = getOtherCategories().map(function (c) {
        return '<a href="' + escapeHtml(c.href) + '" class="eduOtherTopicLink">' + escapeHtml(c.label) + '</a>';
      }).join('');

      root.innerHTML =
        '<div class="eduSimpleGrid">' +
          '<aside class="eduLeftSidebar">' +
            '<h3 class="eduMoreHeading">More on This</h3>' +
            '<div class="eduSimpleList">' + leftListHtml + '</div>' +
          '</aside>' +
          rightDetailHtml +
        '</div>' +

        '<div class="eduOtherTopicsSection">' +
          '<h3 class="eduOtherTopicsLabel">Other Categories</h3>' +
          '<div class="eduOtherTopicsViewport">' +
            '<div class="eduOtherTopicsRow">' + otherCategoriesHtml + '</div>' +
          '</div>' +
        '</div>';

      var otherRow = root.querySelector('.eduOtherTopicsRow');
      if (otherRow && window.uiRenderers && typeof window.uiRenderers.bindOtherCategoriesHorizontalScroll === 'function') {
        window.uiRenderers.bindOtherCategoriesHorizontalScroll(otherRow);
      }

      var nextList = root.querySelector('.eduSimpleList');
      if (nextList) nextList.scrollTop = savedListScroll;
      var nextBody = root.querySelector('.eduDetailScrollBody');
      if (nextBody) nextBody.scrollTop = resetDetailScroll ? 0 : savedBodyScroll;

      startAutoSlide();
    }

    root.addEventListener('mouseenter', function (e) {
      if (e.target && e.target.closest && e.target.closest('#eduMediaCarousel')) {
        isCarouselPaused = true;
      }
    }, true);

    root.addEventListener('mouseleave', function (e) {
      if (e.target && e.target.closest && e.target.closest('#eduMediaCarousel')) {
        isCarouselPaused = false;
      }
    }, true);

    var carouselSwipeStartX = null;
    root.addEventListener('touchstart', function (e) {
      if (e.target && e.target.closest && e.target.closest('.eduCarouselViewport')) {
        carouselSwipeStartX = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : null);
      }
    }, { passive: true });
    root.addEventListener('touchend', function (e) {
      var endX = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : null);
      if (carouselSwipeStartX == null || endX == null) return;
      var dx = endX - carouselSwipeStartX;
      carouselSwipeStartX = null;
      if (Math.abs(dx) > 42) {
        var dir = dx < 0 ? 'next' : 'prev';
        updateCarouselSlide(state.photoIndex + (dir === 'next' ? 1 : -1), dir);
        startAutoSlide();
      }
    });

    root.addEventListener('click', function (e) {
      var arrowBtn = e.target.closest('[data-carousel-dir]');
      if (arrowBtn) {
        var delta = Number(arrowBtn.getAttribute('data-carousel-dir')) || 1;
        updateCarouselSlide(state.photoIndex + delta, delta < 0 ? 'prev' : 'next');
        startAutoSlide();
        return;
      }

      var dotBtn = e.target.closest('[data-carousel-dot]');
      if (dotBtn) {
        var idx = Number(dotBtn.getAttribute('data-carousel-dot')) || 0;
        var dotDir = idx < state.photoIndex ? 'prev' : 'next';
        updateCarouselSlide(idx, dotDir);
        startAutoSlide();
        return;
      }

      var itemBtn = e.target.closest('[data-item-id]');
      if (itemBtn) {
        var nextId = itemBtn.getAttribute('data-item-id');
        if (String(nextId) === String(state.selectedId)) return;

        state.selectedId = nextId;
        state.photoIndex = 0;

        // Update only active class on sidebar items (never tear down sidebar or "Other Categories" below)
        root.querySelectorAll('[data-item-id]').forEach(function (btn) {
          if (String(btn.getAttribute('data-item-id')) === String(nextId)) {
            btn.classList.add('active');
          } else {
            btn.classList.remove('active');
          }
        });

        var selected = getSelectedItem();
        var detailEl = document.getElementById('eduSimpleDetail');
        if (!selected || !detailEl) {
          render(true);
        } else {
          var prefersReduced =
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          clearTimeout(topicTransitionTimer);
          detailEl.classList.add('eduSimpleDetail--no-fade');
          detailEl.querySelectorAll('.eduDetailPane--exit').forEach(function (stale) {
            if (stale.parentNode) stale.parentNode.removeChild(stale);
          });

          if (prefersReduced) {
            detailEl.innerHTML = buildSelectedDetailInnerHtml(selected);
            var bodyEl = document.getElementById('eduDetailScrollBody');
            if (bodyEl) bodyEl.scrollTop = 0;
          } else {
            var outgoingPane = document.createElement('div');
            outgoingPane.className = 'eduDetailPane eduDetailPane--exit';
            outgoingPane.setAttribute('aria-hidden', 'true');
            var appendOutgoingNode = function (node) {
              if (node.nodeType === 1) {
                node.removeAttribute('id');
                node.querySelectorAll('[id]').forEach(function (el) {
                  el.removeAttribute('id');
                });
                node.querySelectorAll('video').forEach(function (v) {
                  try { v.pause(); } catch (err) {}
                });
              }
              outgoingPane.appendChild(node);
            };
            while (detailEl.firstChild) {
              var child = detailEl.firstChild;
              if (child.nodeType === 1 && child.classList.contains('eduDetailPane')) {
                while (child.firstChild) {
                  appendOutgoingNode(child.firstChild);
                }
                detailEl.removeChild(child);
              } else {
                appendOutgoingNode(child);
              }
            }

            var incomingPane = document.createElement('div');
            incomingPane.className = 'eduDetailPane eduDetailPane--enter';
            incomingPane.innerHTML = buildSelectedDetailInnerHtml(selected);

            detailEl.appendChild(outgoingPane);
            detailEl.appendChild(incomingPane);

            var nextScrollBody = incomingPane.querySelector('#eduDetailScrollBody');
            if (nextScrollBody) nextScrollBody.scrollTop = 0;

            topicTransitionTimer = setTimeout(function () {
              if (outgoingPane.parentNode) {
                outgoingPane.parentNode.removeChild(outgoingPane);
              }
              incomingPane.classList.remove('eduDetailPane--enter');
            }, 400);
          }

          startAutoSlide();
        }

        if (window.innerWidth <= 768) {
          var detail = document.getElementById('eduSimpleDetail');
          if (detail) detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }

      var topicLink = e.target.closest('.eduOtherTopicLink');
      if (topicLink) {
        var href = topicLink.getAttribute('href');
        if (href && !href.startsWith('#')) {
          e.preventDefault();
          window.location.href = href;
        }
      }
    });

    if (typeof MutationObserver !== 'undefined') {
      var observer = new MutationObserver(function () {
        removeRecentlyPosted(container);
      });
      observer.observe(container, { childList: true });

      var heroBanner = document.querySelector('.efEiml');
      if (heroBanner) {
        var heroObserver = new MutationObserver(function () {
          syncHeroBanner(categoryConfig);
        });
        heroObserver.observe(heroBanner, { childList: true, subtree: true, characterData: true });
      }
    }

    syncHeroBanner(categoryConfig);
    if (existingCmsInit) {
      applyCmsData(existingCmsInit);
    }
    render(true);

    // Fetch live CMS content directly with no-store so edits/additions/deletions from Admin reflect immediately
    (function fetchLiveCategoryContent() {
      try {
        var reqPromise = (window.apiService && typeof window.apiService.getContent === 'function')
          ? window.apiService.getContent()
          : fetch('/api/content?_t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); });

        Promise.resolve(reqPromise)
          .then(function (json) {
            if (json && json.success && json.data && Array.isArray(json.data.sectorInitiatives)) {
              hasCmsResolved = true;
              applyCmsData(json.data);
              syncHeroBanner(categoryConfig);
              render(false);
            } else {
              throw new Error('Invalid CMS payload');
            }
          })
          .catch(function () {
            if (!hasCmsResolved) {
              hasCmsResolved = true;
              items = (categoryConfig.items || []).slice();
              state.selectedId = items.length ? String(items[0].id) : '';
              render(true);
            }
          });
      } catch (err) {
        hasCmsResolved = true;
        items = (categoryConfig.items || []).slice();
        state.selectedId = items.length ? String(items[0].id) : '';
        render(true);
      }
    })();

    // Re-sync hero banner & "Other Categories" once dynamic CMS data settles if loaded after script execution
    setTimeout(function () {
      var latestCms = window.uiRenderers && window.uiRenderers.state && window.uiRenderers.state.data;
      if (latestCms && Array.isArray(latestCms.sectorInitiatives)) {
        hasCmsResolved = true;
        var changed = applyCmsData(latestCms);
        syncHeroBanner(categoryConfig);
        if (changed) render(false);
      }
    }, 350);
    setTimeout(function () {
      var latestCms = window.uiRenderers && window.uiRenderers.state && window.uiRenderers.state.data;
      if (latestCms && Array.isArray(latestCms.sectorInitiatives)) {
        hasCmsResolved = true;
        var changed = applyCmsData(latestCms);
        syncHeroBanner(categoryConfig);
        if (changed) render(false);
      }
    }, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCategoryShowcase);
  } else {
    initCategoryShowcase();
  }
})();
