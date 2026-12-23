/* Deterministic, rich seed data for e-Hôtels (NO payment history) */
(function () {
  const CAPACITY_PERSONS = {
    Simple: 1,
    Double: 2,
    Triple: 3,
    Suite: 4,
    Penthouse: 6,
  };

  const ALL_AMENITIES = [
    'TV 4K',
    'Climatisation',
    'Wi-Fi Fibre',
    'Jacuzzi',
    'Mini-bar',
    'Balcon',
    'Coffre-fort',
    'Kitchenette',
    'Machine Espresso',
    'Système Audio',
    'Piscine privée',
  ];

  const VIEWS = ['Mer', 'Ville', 'Montagne'];

  const CONDITIONS = [
    'Excellent',
    'Excellent',
    'Excellent',
    'Bon état',
    'Bon état',
    'Bon état',
    'Rayure mineure sur le balcon',
    'Climatiseur légèrement bruyant',
    'Peinture murale écaillée près de la fenêtre',
    'Poignée de tiroir à resserrer',
  ];

  function addDaysIso(baseDate, days) {
    const d = new Date(baseDate.getTime());
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function makeSeedData() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 5 chaînes hôtelières
    const chains = [
      {
        id: 'ch-1',
        name: 'Vice Sunset Resorts',
        headquarters: '1200 Ocean Drive, Miami Beach, FL 33139',
        emails: ['contact@vicesunset.com', 'reservations@vicesunset.com'],
        phones: ['+1 305-555-0101', '+1 800-555-1986'],
      },
      {
        id: 'ch-2',
        name: 'Neon Horizon Collection',
        headquarters: '850 Brickell Avenue, Miami, FL 33131',
        emails: ['info@neonhorizon.com', 'vip@neonhorizon.com'],
        phones: ['+1 305-555-0240', '+1 888-555-2026'],
      },
      {
        id: 'ch-3',
        name: 'PalmAura Hospitality',
        headquarters: '400 Collins Avenue, South Beach, FL 33139',
        emails: ['bonjour@palmaura.com', 'support@palmaura.com'],
        phones: ['+1 305-555-0388', '+1 305-555-0399'],
      },
      {
        id: 'ch-4',
        name: 'Synthwave Suites Group',
        headquarters: '2600 NW 2nd Avenue, Wynwood, FL 33127',
        emails: ['hello@synthwavesuites.com', 'concierge@synthwavesuites.com'],
        phones: ['+1 786-555-0412', '+1 877-555-0490'],
      },
      {
        id: 'ch-5',
        name: 'Velvet Tide Hotels',
        headquarters: '701 E Las Olas Blvd, Fort Lauderdale, FL 33301',
        emails: ['sejours@velvettide.com', 'direction@velvettide.com'],
        phones: ['+1 954-555-0515', '+1 954-555-0520'],
      },
    ];

    // 10 zones (4 hôtels par zone => 40 hôtels total, chaque zone a ≥ 2 hôtels!)
    const zones = [
      'Miami Beach',
      'South Beach',
      'Downtown Miami',
      'Brickell',
      'Wynwood',
      'Coral Gables',
      'Key Biscayne',
      'Coconut Grove',
      'Fort Lauderdale',
      'Palm Beach',
    ];

    const streetsByZone = {
      'Miami Beach': ['Ocean Drive', 'Collins Ave', 'Washington Ave', 'Indian Creek Dr'],
      'South Beach': ['Lincoln Rd', 'Española Way', 'Euclid Ave', 'Alton Rd'],
      'Downtown Miami': ['Biscayne Blvd', 'Flagler St', 'NE 2nd Ave', 'SE 1st St'],
      'Brickell': ['Brickell Ave', 'Brickell Bay Dr', 'SW 8th St', 'SE 10th St'],
      'Wynwood': ['NW 2nd Ave', 'NW 24th St', 'NW 29th St', 'N Miami Ave'],
      'Coral Gables': ['Miracle Mile', 'Ponce de Leon Blvd', 'Biltmore Way', 'Le Jeune Rd'],
      'Key Biscayne': ['Crandon Blvd', 'Harbor Dr', 'Ocean Lane Dr', 'Fernwood Rd'],
      'Coconut Grove': ['Main Hwy', 'Grand Ave', 'Bayshore Dr', 'McFarlane Rd'],
      'Fort Lauderdale': ['Las Olas Blvd', 'Seabreeze Blvd', 'A1A Hwy', 'Sunrise Blvd'],
      'Palm Beach': ['Worth Ave', 'Ocean Blvd', 'Royal Poinciana Way', 'Cocoanut Row'],
    };

    const hotelPrefixes = [
      ['Solaris', 'Mirage', 'Flamingo', 'Eclipse', 'Starlight', 'Oasis', 'Vortex', 'Lagoon'],
      ['Prism', 'Pulse', 'Aether', 'Skyline', 'Aura', 'Nova', 'Cobalt', 'Horizon'],
      ['Hibiscus', 'Coral', 'Azure', 'Tropica', 'Riviera', 'Breeze', 'Solstice', 'Marina'],
      ['Retro', 'Vapor', 'Arcade', 'Chrome', 'Laser', 'Electric', 'Spectrum', 'Metro'],
      ['Velvet', 'Sapphire', 'Amber', 'Dusk', 'Tide', 'Crystal', 'Orchid', 'Harbor'],
    ];

    const hotelSuffixes = ['Palace', 'Tower', 'Retreat', 'Suites', 'Grand Hotel', 'Resort', 'Lounge', 'Bay'];

    const firstNames = [
      'Camille', 'Lucas', 'Sofia', 'Noah', 'Léa', 'Gabriel', 'Inès', 'Léo',
      'Maya', 'Ethan', 'Chloé', 'Raphaël', 'Zara', 'Théo', 'Amélie', 'Mathis',
      'Jade', 'Hugo', 'Nadia', 'Axel', 'Clara', 'Adam', 'Mélina', 'Julien',
      'Kenza', 'Simon', 'Elena', 'Maxime', 'Salma', 'Félix', 'Yasmine', 'Victor',
      'Naomi', 'Olivier', 'Lina', 'Sami', 'Amina', 'Antoine', 'Rania', 'Dorian',
      'Élodie', 'Benoît', 'Sarah', 'Nicolas', 'Océane', 'Kevin', 'Farah', 'Bastien',
      'Audrey', 'Karim', 'Manon', 'Tristan', 'Hana', 'Romain', 'Inaya', 'Dylan',
    ];

    const lastNames = [
      'Tremblay', 'Gagnon', 'Roy', 'Côté', 'Bouchard', 'Gauthier', 'Morin', 'Lavoie',
      'Fortin', 'Gagné', 'Ouellet', 'Pelletier', 'Bélanger', 'Lévesque', 'Bergeron', 'Leblanc',
      'Paquette', 'Girard', 'Simard', 'Boucher', 'Caron', 'Beaulieu', 'Cloutier', 'Dubé',
      'Poirier', 'Fournier', 'Lapointe', 'Leclerc', 'Lefebvre', 'Mercier', 'Benali', 'Haddad',
      'Laurent', 'Fontaine', 'Rousseau', 'Moreau', 'Vargas', 'Delgado', 'Castillo', 'Mendoza',
    ];

    const hotels = [];
    const employees = [];
    const rooms = [];
    let hotelIdx = 0;
    let roomSeq = 1;
    let empSeq = 1;

    // Assign 40 hotels: 8 per chain, 4 per zone
    for (let c = 0; c < chains.length; c++) {
      const chain = chains[c];
      for (let k = 0; k < 8; k++) {
        const zone = zones[(c * 2 + k) % zones.length];
        const streetIdx = Math.floor(hotelIdx / 10) % 4;
        const streetList = streetsByZone[zone];
        const street = streetList[(c + k) % streetList.length];
        const streetNum = 110 + ((hotelIdx * 73) % 1800);
        const category = [3, 4, 5][(c + k) % 3];
        const hotelId = `ht-${hotelIdx + 1}`;
        const name = `${hotelPrefixes[c][k]} ${hotelSuffixes[(c + k) % hotelSuffixes.length]}`;
        const domain = chain.emails[0].split('@')[1];
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '');

        // Manager for this hotel
        const mgrId = `emp-${empSeq}`;
        const mgrFirst = firstNames[(empSeq - 1) % firstNames.length];
        const mgrLast = lastNames[(empSeq * 3) % lastNames.length];
        employees.push({
          id: mgrId,
          fullName: `${mgrFirst} ${mgrLast}`,
          address: `${220 + empSeq * 11} ${street}, ${zone}, FL`,
          ssn: `${300 + ((empSeq * 17) % 699)}-${String(100 + ((empSeq * 31) % 899)).padStart(3, '0')}-${String(100 + ((empSeq * 47) % 899)).padStart(3, '0')}`,
          role: 'Gestionnaire',
          hotelId,
        });
        empSeq++;

        hotels.push({
          id: hotelId,
          chainId: chain.id,
          name,
          category,
          zone,
          address: `${streetNum} ${street}, ${zone}, FL`,
          emails: [`${slug}@${domain}`, `desk.${slug}@${domain}`],
          phones: [`+1 305-555-${String(1000 + hotelIdx * 17).slice(-4)}`, `+1 786-555-${String(2000 + hotelIdx * 13).slice(-4)}`],
          managerId: mgrId,
        });

        // 5 or 6 rooms per hotel (220 rooms total: even index -> 6, odd index -> 5)
        const numRooms = hotelIdx % 2 === 0 ? 6 : 5;
        const capacityPlan = numRooms === 6
          ? ['Simple', 'Double', 'Double', 'Triple', 'Suite', 'Penthouse']
          : ['Simple', 'Double', 'Triple', 'Suite', 'Penthouse'];

        for (let r = 0; r < numRooms; r++) {
          const cap = capacityPlan[r];
          const basePrice = {
            Simple: 115,
            Double: 165,
            Triple: 225,
            Suite: 340,
            Penthouse: 620,
          }[cap];
          const catBonus = category === 5 ? 95 : category === 4 ? 40 : 0;
          const view = (zone === 'Miami Beach' || zone === 'South Beach' || zone === 'Key Biscayne' || zone === 'Palm Beach')
            ? VIEWS[(r + hotelIdx) % 3 === 2 ? 1 : 0]
            : VIEWS[(r + hotelIdx) % 3];
          const viewBonus = view === 'Mer' ? 35 : view === 'Montagne' ? 15 : 0;
          const price = basePrice + catBonus + viewBonus + ((hotelIdx * 7 + r * 11) % 35);

          const baseArea = {
            Simple: 24,
            Double: 34,
            Triple: 44,
            Suite: 68,
            Penthouse: 128,
          }[cap];
          const area = baseArea + ((hotelIdx * 5 + r * 9) % (cap === 'Penthouse' ? 42 : 16));

          const amenities = ['TV 4K', 'Climatisation', 'Wi-Fi Fibre'];
          if (cap === 'Double' || cap === 'Triple' || cap === 'Suite' || cap === 'Penthouse') {
            amenities.push('Mini-bar', 'Coffre-fort');
          }
          if (view === 'Mer' || cap === 'Suite' || cap === 'Penthouse' || (hotelIdx + r) % 2 === 0) {
            amenities.push('Balcon');
          }
          if (cap === 'Suite' || cap === 'Penthouse' || (category === 5 && r >= 2)) {
            amenities.push('Jacuzzi', 'Machine Espresso');
          }
          if (cap === 'Triple' || cap === 'Suite') {
            amenities.push('Kitchenette');
          }
          if (cap === 'Penthouse') {
            amenities.push('Système Audio', 'Piscine privée');
          } else if (category === 5 && r % 2 === 0) {
            amenities.push('Système Audio');
          }

          const extraBed = cap === 'Simple' ? r % 3 === 1 : true;
          const condition = CONDITIONS[(hotelIdx * 3 + r * 7) % CONDITIONS.length];
          const floor = cap === 'Penthouse' ? 12 + (hotelIdx % 6) : 1 + r;
          const roomNumber = cap === 'Penthouse' ? `PH-${floor}` : `${floor}0${(r % 5) + 1}`;

          rooms.push({
            id: `rm-${roomSeq++}`,
            hotelId,
            roomNumber,
            capacity: cap,
            price,
            area,
            amenities: Array.from(new Set(amenities)),
            view,
            extraBed,
            condition,
          });
        }

        hotelIdx++;
      }
    }

    // 16 additional staff (receptionists, agents, supervisors)
    const extraRoles = ['Réceptionniste', "Agent d'accueil", 'Superviseur', 'Concierge'];
    for (let i = 0; i < 16; i++) {
      const assignedHotel = hotels[(i * 2) % hotels.length];
      employees.push({
        id: `emp-${empSeq}`,
        fullName: `${firstNames[(empSeq + 5) % firstNames.length]} ${lastNames[(empSeq * 5) % lastNames.length]}`,
        address: `${400 + i * 29} Bayshore Drive, ${assignedHotel.zone}, FL`,
        ssn: `${500 + ((empSeq * 19) % 499)}-${String(200 + ((empSeq * 23) % 799)).padStart(3, '0')}-${String(100 + ((empSeq * 37) % 899)).padStart(3, '0')}`,
        role: extraRoles[i % extraRoles.length],
        hotelId: assignedHotel.id,
      });
      empSeq++;
    }

    // 18 clients
    const clientData = [
      ['Alexandre Moreau', '452 Ocean Blvd, Miami Beach, FL'],
      ['Sarah Benali', '118 Rue Laurier, Montréal, QC'],
      ['Mateo Delgado', '790 Brickell Ave, Miami, FL'],
      ['Emma Tremblay', '240 Rideau St, Ottawa, ON'],
      ['Liam Gagnon', '88 Lincoln Rd, South Beach, FL'],
      ['Inès Laurent', '1512 Collins Ave, Miami Beach, FL'],
      ['Lucas Roy', '305 Worth Ave, Palm Beach, FL'],
      ['Sofia Vargas', '640 NW 24th St, Wynwood, FL'],
      ['Noah Bouchard', '910 Miracle Mile, Coral Gables, FL'],
      ['Chloé Fortin', '202 Crandon Blvd, Key Biscayne, FL'],
      ['Karim Haddad', '415 Grand Ave, Coconut Grove, FL'],
      ['Léa Pelletier', '1120 Las Olas Blvd, Fort Lauderdale, FL'],
      ['Gabriel Côté', '525 Flagler St, Downtown Miami, FL'],
      ['Maya Castillo', '334 Seabreeze Blvd, Fort Lauderdale, FL'],
      ['Théo Gauthier', '680 Bayshore Dr, Coconut Grove, FL'],
      ['Zara Mendoza', '1490 Washington Ave, Miami Beach, FL'],
      ['Adam Leclerc', '710 Ponce de Leon Blvd, Coral Gables, FL'],
      ['Amélie Girard', '950 Brickell Bay Dr, Brickell, FL'],
    ];

    const clients = clientData.map(([fullName, address], i) => ({
      id: `cl-${i + 1}`,
      fullName,
      address,
      ssn: `${410 + i * 19}-${String(200 + i * 37).padStart(3, '0')}-${String(105 + i * 41).padStart(3, '0')}`,
      registeredAt: addDaysIso(today, -(15 + i * 24)),
    }));

    // Helper to build snapshot cleanly (NO payment history!)
    const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));
    const hotelById = Object.fromEntries(hotels.map((h) => [h.id, h]));
    const chainById = Object.fromEntries(chains.map((c) => [c.id, c]));
    const clientById = Object.fromEntries(clients.map((c) => [c.id, c]));
    const empById = Object.fromEntries(employees.map((e) => [e.id, e]));

    function buildRes(id, clientId, roomId, offsetIn, offsetOut, status, createdOffset) {
      const r = roomById[roomId];
      const h = hotelById[r.hotelId];
      const ch = chainById[h.chainId];
      const cl = clientById[clientId];
      return {
        id,
        clientId,
        roomId,
        hotelId: h.id,
        chainId: ch.id,
        checkIn: addDaysIso(today, offsetIn),
        checkOut: addDaysIso(today, offsetOut),
        status, // 'active' | 'checked_in' | 'cancelled' | 'archived'
        createdAt: addDaysIso(today, createdOffset),
        snapshot: {
          chainName: ch.name,
          hotelName: h.name,
          hotelZone: h.zone,
          hotelCategory: h.category,
          roomNumber: r.roomNumber,
          roomCapacity: r.capacity,
          roomPrice: r.price,
          clientName: cl.fullName,
        },
        archivedFlags: {
          chain: false,
          hotel: false,
          room: false,
          client: false,
        },
      };
    }

    function buildRent(id, clientId, employeeId, roomId, offsetIn, offsetOut, status, reservationId, createdOffset) {
      const r = roomById[roomId];
      const h = hotelById[r.hotelId];
      const ch = chainById[h.chainId];
      const cl = clientById[clientId];
      const emp = empById[employeeId];
      return {
        id,
        clientId,
        employeeId,
        roomId,
        hotelId: h.id,
        chainId: ch.id,
        reservationId: reservationId || null,
        checkIn: addDaysIso(today, offsetIn),
        checkOut: addDaysIso(today, offsetOut),
        status, // 'active' | 'completed' | 'archived'
        createdAt: addDaysIso(today, createdOffset),
        snapshot: {
          chainName: ch.name,
          hotelName: h.name,
          hotelZone: h.zone,
          hotelCategory: h.category,
          roomNumber: r.roomNumber,
          roomCapacity: r.capacity,
          roomPrice: r.price,
          clientName: cl.fullName,
          employeeName: emp.fullName,
        },
        archivedFlags: {
          chain: false,
          hotel: false,
          room: false,
          client: false,
          employee: false,
        },
      };
    }

    // 12 existing reservations (8 active, 3 checked_in, 1 cancelled)
    const reservations = [
      buildRes('res-1', 'cl-1', 'rm-2', 0, 3, 'active', -6),
      buildRes('res-2', 'cl-2', 'rm-10', 1, 5, 'active', -4),
      buildRes('res-3', 'cl-3', 'rm-22', 0, 4, 'active', -7),
      buildRes('res-4', 'cl-4', 'rm-35', 2, 6, 'active', -3),
      buildRes('res-5', 'cl-5', 'rm-48', 1, 4, 'active', -5),
      buildRes('res-6', 'cl-6', 'rm-62', 3, 7, 'active', -2),
      buildRes('res-7', 'cl-7', 'rm-78', 0, 2, 'active', -8),
      buildRes('res-8', 'cl-8', 'rm-95', 4, 8, 'active', -1),
      buildRes('res-9', 'cl-9', 'rm-14', -2, 2, 'checked_in', -12),
      buildRes('res-10', 'cl-10', 'rm-40', -1, 3, 'checked_in', -10),
      buildRes('res-11', 'cl-11', 'rm-70', -10, -6, 'checked_in', -20),
      buildRes('res-12', 'cl-12', 'rm-110', 5, 9, 'cancelled', -9),
    ];

    // 9 existing rentals (5 active, 4 completed)
    const rentals = [
      buildRent('rent-1', 'cl-9', 'emp-3', 'rm-14', -2, 2, 'active', 'res-9', -2),
      buildRent('rent-2', 'cl-10', 'emp-8', 'rm-40', -1, 3, 'active', 'res-10', -1),
      buildRent('rent-3', 'cl-13', 'emp-41', 'rm-5', 0, 3, 'active', null, 0),
      buildRent('rent-4', 'cl-14', 'emp-42', 'rm-28', -1, 4, 'active', null, -1),
      buildRent('rent-5', 'cl-15', 'emp-43', 'rm-84', 0, 2, 'active', null, 0),
      buildRent('rent-6', 'cl-11', 'emp-13', 'rm-70', -10, -6, 'completed', 'res-11', -10),
      buildRent('rent-7', 'cl-16', 'emp-44', 'rm-125', -18, -14, 'completed', null, -18),
      buildRent('rent-8', 'cl-17', 'emp-45', 'rm-142', -25, -21, 'completed', null, -25),
      buildRent('rent-9', 'cl-18', 'emp-46', 'rm-180', -32, -28, 'completed', null, -32),
    ];

    return {
      version: 1,
      chains,
      hotels,
      rooms,
      clients,
      employees,
      reservations,
      rentals,
    };
  }

  window.EH_CONSTANTS = {
    CAPACITY_PERSONS,
    ALL_AMENITIES,
    VIEWS,
    CONDITIONS,
    addDaysIso,
  };
  window.makeSeedData = makeSeedData;
})();
