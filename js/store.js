/* Persistent localStorage store with relational integrity, cascade archiving, and live analytics views */
(function () {
  const STORAGE_KEY = 'ehotels_miami_neon_v1';

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function datesOverlap(startA, endA, startB, endB) {
    return startA < endB && endA > startB;
  }

  function calcNights(checkIn, checkOut) {
    if (!checkIn || !checkOut) return 0;
    const a = new Date(checkIn + 'T00:00:00');
    const b = new Date(checkOut + 'T00:00:00');
    const diff = Math.round((b - a) / 86400000);
    return Math.max(0, diff);
  }

  class EHotelsStore {
    constructor() {
      this.listeners = new Set();
      this.state = this.load();
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.version === 1 && Array.isArray(parsed.chains) && Array.isArray(parsed.hotels)) {
            return parsed;
          }
        }
      } catch (err) {
        console.warn('Could not load saved state, re-seeding:', err);
      }
      const fresh = window.makeSeedData();
      this.saveRaw(fresh);
      return fresh;
    }

    saveRaw(data) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (err) {
        console.error('Failed to persist state in localStorage:', err);
      }
    }

    commit() {
      this.saveRaw(this.state);
      this.listeners.forEach((fn) => fn(this.state));
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    resetToSeed() {
      this.state = window.makeSeedData();
      this.commit();
    }

    // ---- Lookups ----
    getChain(id) {
      return this.state.chains.find((c) => c.id === id) || null;
    }
    getHotel(id) {
      return this.state.hotels.find((h) => h.id === id) || null;
    }
    getRoom(id) {
      return this.state.rooms.find((r) => r.id === id) || null;
    }
    getClient(id) {
      return this.state.clients.find((c) => c.id === id) || null;
    }
    getEmployee(id) {
      return this.state.employees.find((e) => e.id === id) || null;
    }

    getHotelCountByChain(chainId) {
      return this.state.hotels.filter((h) => h.chainId === chainId).length;
    }

    getRoomCountByHotel(hotelId) {
      return this.state.rooms.filter((r) => r.hotelId === hotelId).length;
    }

    getZones() {
      return Array.from(new Set(this.state.hotels.map((h) => h.zone))).sort((a, b) => a.localeCompare(b, 'fr'));
    }

    getPriceBounds() {
      if (!this.state.rooms.length) return { min: 0, max: 1000 };
      let min = Infinity;
      let max = -Infinity;
      for (const r of this.state.rooms) {
        if (r.price < min) min = r.price;
        if (r.price > max) max = r.price;
      }
      return { min: Math.floor(min / 10) * 10, max: Math.ceil(max / 10) * 10 };
    }

    getAreaBounds() {
      if (!this.state.rooms.length) return { min: 0, max: 200 };
      let min = Infinity;
      let max = -Infinity;
      for (const r of this.state.rooms) {
        if (r.area < min) min = r.area;
        if (r.area > max) max = r.area;
      }
      return { min: Math.floor(min / 5) * 5, max: Math.ceil(max / 5) * 5 };
    }

    getHotelSizeBounds() {
      if (!this.state.hotels.length) return { min: 0, max: 20 };
      let min = Infinity;
      let max = -Infinity;
      for (const h of this.state.hotels) {
        const cnt = this.getRoomCountByHotel(h.id);
        if (cnt < min) min = cnt;
        if (cnt > max) max = cnt;
      }
      return { min, max };
    }

    // ---- Availability ----
    isRoomAvailable(roomId, checkIn, checkOut, ignoreReservationId = null) {
      if (!this.getRoom(roomId)) return false;
      for (const res of this.state.reservations) {
        if (res.status !== 'active') continue;
        if (ignoreReservationId && res.id === ignoreReservationId) continue;
        if (res.roomId === roomId && datesOverlap(res.checkIn, res.checkOut, checkIn, checkOut)) {
          return false;
        }
      }
      for (const rent of this.state.rentals) {
        if (rent.status !== 'active') continue;
        if (rent.roomId === roomId && datesOverlap(rent.checkIn, rent.checkOut, checkIn, checkOut)) {
          return false;
        }
      }
      return true;
    }

    searchAvailableRooms(filters) {
      const {
        checkIn,
        checkOut,
        capacity,
        minArea,
        maxArea,
        chainId,
        category,
        minHotelRooms,
        maxHotelRooms,
        minPrice,
        maxPrice,
        zone,
        sort,
      } = filters;

      const chainMap = Object.fromEntries(this.state.chains.map((c) => [c.id, c]));
      const hotelMap = Object.fromEntries(this.state.hotels.map((h) => [h.id, h]));
      const roomCounts = {};
      for (const r of this.state.rooms) {
        roomCounts[r.hotelId] = (roomCounts[r.hotelId] || 0) + 1;
      }

      const validDates = checkIn && checkOut && checkOut > checkIn;
      const results = [];

      for (const room of this.state.rooms) {
        const hotel = hotelMap[room.hotelId];
        if (!hotel) continue;
        const chain = chainMap[hotel.chainId];
        if (!chain) continue;

        if (validDates && !this.isRoomAvailable(room.id, checkIn, checkOut)) continue;
        if (capacity && capacity !== 'ALL' && room.capacity !== capacity) continue;
        if (minArea != null && room.area < Number(minArea)) continue;
        if (maxArea != null && room.area > Number(maxArea)) continue;
        if (chainId && chainId !== 'ALL' && chain.id !== chainId) continue;
        if (category && category !== 'ALL' && hotel.category !== Number(category)) continue;

        const hotelRooms = roomCounts[hotel.id] || 0;
        if (minHotelRooms != null && hotelRooms < Number(minHotelRooms)) continue;
        if (maxHotelRooms != null && hotelRooms > Number(maxHotelRooms)) continue;

        if (minPrice != null && room.price < Number(minPrice)) continue;
        if (maxPrice != null && room.price > Number(maxPrice)) continue;
        if (zone && zone !== 'ALL' && hotel.zone !== zone) continue;

        results.push({
          room,
          hotel,
          chain,
          hotelRoomCount: hotelRooms,
        });
      }

      results.sort((a, b) => {
        switch (sort) {
          case 'price_desc': return b.room.price - a.room.price;
          case 'area_desc': return b.room.area - a.room.area;
          case 'category_desc': return b.hotel.category - a.hotel.category || a.room.price - b.room.price;
          case 'price_asc':
          default:
            return a.room.price - b.room.price;
        }
      });

      return results;
    }

    // ---- Bookings: Reservations & Rentals (NO payments) ----
    _snapshotFor(room, hotel, chain, client, employee = null) {
      const snap = {
        chainName: chain ? chain.name : 'Chaîne inconnue',
        hotelName: hotel ? hotel.name : 'Hôtel inconnu',
        hotelZone: hotel ? hotel.zone : '',
        hotelCategory: hotel ? hotel.category : 3,
        roomNumber: room ? room.roomNumber : '—',
        roomCapacity: room ? room.capacity : '',
        roomPrice: room ? room.price : 0,
        clientName: client ? client.fullName : 'Client inconnu',
      };
      if (employee) snap.employeeName = employee.fullName;
      return snap;
    }

    createReservation({ roomId, clientId, checkIn, checkOut }) {
      const room = this.getRoom(roomId);
      if (!room) throw new Error('Chambre introuvable.');
      const hotel = this.getHotel(room.hotelId);
      const chain = hotel ? this.getChain(hotel.chainId) : null;
      const client = this.getClient(clientId);
      if (!hotel || !chain) throw new Error("Hôtel ou chaîne associée introuvable.");
      if (!client) throw new Error('Veuillez sélectionner ou créer un client.');
      if (!checkIn || !checkOut || checkOut <= checkIn) {
        throw new Error('La date de départ doit être postérieure à la date d’arrivée.');
      }
      if (!this.isRoomAvailable(roomId, checkIn, checkOut)) {
        throw new Error('Cette chambre n’est plus disponible pour ces dates.');
      }

      const reservation = {
        id: uid('res'),
        clientId,
        roomId,
        hotelId: hotel.id,
        chainId: chain.id,
        checkIn,
        checkOut,
        status: 'active',
        createdAt: todayIso(),
        snapshot: this._snapshotFor(room, hotel, chain, client),
        archivedFlags: { chain: false, hotel: false, room: false, client: false },
      };
      this.state.reservations.unshift(reservation);
      this.commit();
      return reservation;
    }

    cancelReservation(reservationId) {
      const res = this.state.reservations.find((r) => r.id === reservationId);
      if (!res) throw new Error('Réservation introuvable.');
      if (res.status !== 'active') throw new Error('Seule une réservation active peut être annulée.');
      res.status = 'cancelled';
      this.commit();
      return res;
    }

    checkInReservation(reservationId, employeeId) {
      const res = this.state.reservations.find((r) => r.id === reservationId);
      if (!res) throw new Error('Réservation introuvable.');
      if (res.status !== 'active') throw new Error('Cette réservation ne peut pas être convertie en location.');
      const emp = this.getEmployee(employeeId);
      if (!emp) throw new Error('Veuillez assigner un employé responsable.');
      const room = this.getRoom(res.roomId);
      const hotel = room ? this.getHotel(room.hotelId) : null;
      const chain = hotel ? this.getChain(hotel.chainId) : null;
      if (!room || !hotel || !chain) {
        throw new Error('Impossible : la chambre, l’hôtel ou la chaîne a été archivé(e).');
      }
      const client = this.getClient(res.clientId);

      // Update reservation status
      res.status = 'checked_in';

      // Create rental preserving snapshot
      const rental = {
        id: uid('rent'),
        clientId: res.clientId,
        employeeId: emp.id,
        roomId: res.roomId,
        hotelId: hotel.id,
        chainId: chain.id,
        reservationId: res.id,
        checkIn: res.checkIn,
        checkOut: res.checkOut,
        status: 'active',
        createdAt: todayIso(),
        snapshot: {
          ...res.snapshot,
          clientName: client ? client.fullName : res.snapshot.clientName,
          employeeName: emp.fullName,
        },
        archivedFlags: {
          chain: false,
          hotel: false,
          room: false,
          client: !client,
          employee: false,
        },
      };

      this.state.rentals.unshift(rental);
      this.commit();
      return rental;
    }

    createDirectRental({ roomId, clientId, employeeId, checkIn, checkOut }) {
      const room = this.getRoom(roomId);
      if (!room) throw new Error('Chambre introuvable.');
      const hotel = this.getHotel(room.hotelId);
      const chain = hotel ? this.getChain(hotel.chainId) : null;
      const client = this.getClient(clientId);
      const emp = this.getEmployee(employeeId);
      if (!hotel || !chain) throw new Error('Hôtel ou chaîne introuvable.');
      if (!client) throw new Error('Veuillez sélectionner ou créer un client.');
      if (!emp) throw new Error('Veuillez assigner un employé responsable.');
      if (!checkIn || !checkOut || checkOut <= checkIn) {
        throw new Error('La date de départ doit être postérieure à la date d’arrivée.');
      }
      if (!this.isRoomAvailable(roomId, checkIn, checkOut)) {
        throw new Error('Cette chambre est déjà réservée ou louée sur cette période.');
      }

      const rental = {
        id: uid('rent'),
        clientId,
        employeeId,
        roomId,
        hotelId: hotel.id,
        chainId: chain.id,
        reservationId: null,
        checkIn,
        checkOut,
        status: 'active',
        createdAt: todayIso(),
        snapshot: this._snapshotFor(room, hotel, chain, client, emp),
        archivedFlags: { chain: false, hotel: false, room: false, client: false, employee: false },
      };

      this.state.rentals.unshift(rental);
      this.commit();
      return rental;
    }

    completeRental(rentalId) {
      const rent = this.state.rentals.find((r) => r.id === rentalId);
      if (!rent) throw new Error('Location introuvable.');
      if (rent.status !== 'active') throw new Error('Cette location est déjà terminée.');
      rent.status = 'completed';
      this.commit();
      return rent;
    }

    // ---- Cascade Impact Preview ----
    getCascadeImpact(entity, id) {
      if (entity === 'chain') {
        const hotelIds = this.state.hotels.filter((h) => h.chainId === id).map((h) => h.id);
        const roomIds = this.state.rooms.filter((r) => hotelIds.includes(r.hotelId)).map((r) => r.id);
        const reservations = this.state.reservations.filter((r) => r.chainId === id).length;
        const rentals = this.state.rentals.filter((r) => r.chainId === id).length;
        return { hotels: hotelIds.length, rooms: roomIds.length, reservations, rentals };
      }
      if (entity === 'hotel') {
        const roomIds = this.state.rooms.filter((r) => r.hotelId === id).map((r) => r.id);
        const reservations = this.state.reservations.filter((r) => r.hotelId === id).length;
        const rentals = this.state.rentals.filter((r) => r.hotelId === id).length;
        return { hotels: 0, rooms: roomIds.length, reservations, rentals };
      }
      if (entity === 'room') {
        const reservations = this.state.reservations.filter((r) => r.roomId === id).length;
        const rentals = this.state.rentals.filter((r) => r.roomId === id).length;
        return { hotels: 0, rooms: 0, reservations, rentals };
      }
      if (entity === 'client') {
        const reservations = this.state.reservations.filter((r) => r.clientId === id).length;
        const rentals = this.state.rentals.filter((r) => r.clientId === id).length;
        return { hotels: 0, rooms: 0, reservations, rentals };
      }
      if (entity === 'employee') {
        const rentals = this.state.rentals.filter((r) => r.employeeId === id).length;
        const hotelsManaged = this.state.hotels.filter((h) => h.managerId === id).length;
        return { hotelsManaged, rentals };
      }
      return {};
    }

    // ---- CRUD: Chains ----
    saveChain(data, id = null) {
      const name = (data.name || '').trim();
      const headquarters = (data.headquarters || '').trim();
      if (!name || !headquarters) throw new Error('Le nom et le siège social sont obligatoires.');
      const emails = (data.emails || []).map((e) => e.trim()).filter(Boolean);
      const phones = (data.phones || []).map((p) => p.trim()).filter(Boolean);
      if (!emails.length) throw new Error('Au moins une adresse e-mail est requise.');
      if (!phones.length) throw new Error('Au moins un numéro de téléphone est requis.');

      if (id) {
        const chain = this.getChain(id);
        if (!chain) throw new Error('Chaîne introuvable.');
        chain.name = name;
        chain.headquarters = headquarters;
        chain.emails = emails;
        chain.phones = phones;
        this.commit();
        return chain;
      }
      const created = { id: uid('ch'), name, headquarters, emails, phones };
      this.state.chains.push(created);
      this.commit();
      return created;
    }

    deleteChain(id) {
      const chain = this.getChain(id);
      if (!chain) throw new Error('Chaîne introuvable.');
      const hotelIds = this.state.hotels.filter((h) => h.chainId === id).map((h) => h.id);
      const roomIds = new Set(this.state.rooms.filter((r) => hotelIds.includes(r.hotelId)).map((r) => r.id));

      // Preserve history snapshots and mark archived flags
      for (const res of this.state.reservations) {
        if (res.chainId === id || hotelIds.includes(res.hotelId) || roomIds.has(res.roomId)) {
          res.archivedFlags = { ...(res.archivedFlags || {}), chain: true, hotel: true, room: true };
          if (res.status === 'active') res.status = 'archived';
        }
      }
      for (const rent of this.state.rentals) {
        if (rent.chainId === id || hotelIds.includes(rent.hotelId) || roomIds.has(rent.roomId)) {
          rent.archivedFlags = { ...(rent.archivedFlags || {}), chain: true, hotel: true, room: true };
          if (rent.status === 'active') rent.status = 'archived';
        }
      }

      // Unassign employees linked to deleted hotels
      for (const emp of this.state.employees) {
        if (hotelIds.includes(emp.hotelId)) emp.hotelId = null;
      }

      // Cascade delete rooms, hotels, chain
      this.state.rooms = this.state.rooms.filter((r) => !roomIds.has(r.id));
      this.state.hotels = this.state.hotels.filter((h) => h.chainId !== id);
      this.state.chains = this.state.chains.filter((c) => c.id !== id);
      this.commit();
    }

    // ---- CRUD: Hotels ----
    saveHotel(data, id = null) {
      const chainId = (data.chainId || '').trim();
      const name = (data.name || '').trim();
      const zone = (data.zone || '').trim();
      const address = (data.address || '').trim();
      const category = Number(data.category);
      if (!chainId || !this.getChain(chainId)) {
        throw new Error('Un hôtel ne peut pas exister sans chaîne hôtelière valide.');
      }
      if (!name || !zone || !address) {
        throw new Error('Le nom, la zone et l’adresse sont obligatoires.');
      }
      if (![1, 2, 3, 4, 5].includes(category)) {
        throw new Error('La catégorie doit être comprise entre 1 et 5 étoiles.');
      }
      const emails = (data.emails || []).map((e) => e.trim()).filter(Boolean);
      const phones = (data.phones || []).map((p) => p.trim()).filter(Boolean);
      if (!emails.length || !phones.length) {
        throw new Error('Veuillez fournir au moins un e-mail et un téléphone.');
      }
      const managerId = data.managerId || null;

      if (id) {
        const hotel = this.getHotel(id);
        if (!hotel) throw new Error('Hôtel introuvable.');
        hotel.chainId = chainId;
        hotel.name = name;
        hotel.zone = zone;
        hotel.address = address;
        hotel.category = category;
        hotel.emails = emails;
        hotel.phones = phones;
        hotel.managerId = managerId;
        if (managerId) {
          const emp = this.getEmployee(managerId);
          if (emp) emp.hotelId = hotel.id;
        }
        this.commit();
        return hotel;
      }

      const created = {
        id: uid('ht'),
        chainId,
        name,
        zone,
        address,
        category,
        emails,
        phones,
        managerId,
      };
      this.state.hotels.push(created);
      if (managerId) {
        const emp = this.getEmployee(managerId);
        if (emp) emp.hotelId = created.id;
      }
      this.commit();
      return created;
    }

    deleteHotel(id) {
      const hotel = this.getHotel(id);
      if (!hotel) throw new Error('Hôtel introuvable.');
      const roomIds = new Set(this.state.rooms.filter((r) => r.hotelId === id).map((r) => r.id));

      for (const res of this.state.reservations) {
        if (res.hotelId === id || roomIds.has(res.roomId)) {
          res.archivedFlags = { ...(res.archivedFlags || {}), hotel: true, room: true };
          if (res.status === 'active') res.status = 'archived';
        }
      }
      for (const rent of this.state.rentals) {
        if (rent.hotelId === id || roomIds.has(rent.roomId)) {
          rent.archivedFlags = { ...(rent.archivedFlags || {}), hotel: true, room: true };
          if (rent.status === 'active') rent.status = 'archived';
        }
      }

      for (const emp of this.state.employees) {
        if (emp.hotelId === id) emp.hotelId = null;
      }

      this.state.rooms = this.state.rooms.filter((r) => r.hotelId !== id);
      this.state.hotels = this.state.hotels.filter((h) => h.id !== id);
      this.commit();
    }

    // ---- CRUD: Rooms ----
    saveRoom(data, id = null) {
      const hotelId = (data.hotelId || '').trim();
      if (!hotelId || !this.getHotel(hotelId)) {
        throw new Error('Une chambre ne peut pas exister sans hôtel valide.');
      }
      const roomNumber = (data.roomNumber || '').trim();
      const capacity = (data.capacity || '').trim();
      const price = Number(data.price);
      const area = Number(data.area);
      const view = (data.view || '').trim();
      const extraBed = Boolean(data.extraBed);
      const condition = (data.condition || 'Excellent').trim();
      const amenities = Array.isArray(data.amenities) ? data.amenities : [];

      if (!roomNumber) throw new Error('Le numéro de chambre est obligatoire.');
      if (!capacity) throw new Error('La capacité est obligatoire.');
      if (!Number.isFinite(price) || price <= 0) throw new Error('Le prix doit être un nombre positif.');
      if (!Number.isFinite(area) || area <= 0) throw new Error('La superficie doit être un nombre positif.');
      if (!view) throw new Error('La vue est obligatoire.');

      if (id) {
        const room = this.getRoom(id);
        if (!room) throw new Error('Chambre introuvable.');
        room.hotelId = hotelId;
        room.roomNumber = roomNumber;
        room.capacity = capacity;
        room.price = Math.round(price);
        room.area = Math.round(area);
        room.view = view;
        room.extraBed = extraBed;
        room.condition = condition || 'Excellent';
        room.amenities = amenities;
        this.commit();
        return room;
      }

      const created = {
        id: uid('rm'),
        hotelId,
        roomNumber,
        capacity,
        price: Math.round(price),
        area: Math.round(area),
        view,
        extraBed,
        condition: condition || 'Excellent',
        amenities,
      };
      this.state.rooms.push(created);
      this.commit();
      return created;
    }

    deleteRoom(id) {
      const room = this.getRoom(id);
      if (!room) throw new Error('Chambre introuvable.');

      for (const res of this.state.reservations) {
        if (res.roomId === id) {
          res.archivedFlags = { ...(res.archivedFlags || {}), room: true };
          if (res.status === 'active') res.status = 'archived';
        }
      }
      for (const rent of this.state.rentals) {
        if (rent.roomId === id) {
          rent.archivedFlags = { ...(rent.archivedFlags || {}), room: true };
          if (rent.status === 'active') rent.status = 'archived';
        }
      }

      this.state.rooms = this.state.rooms.filter((r) => r.id !== id);
      this.commit();
    }

    // ---- CRUD: Clients ----
    saveClient(data, id = null) {
      const fullName = (data.fullName || '').trim();
      const address = (data.address || '').trim();
      const ssn = (data.ssn || '').trim();
      const registeredAt = (data.registeredAt || todayIso()).trim();
      if (!fullName || !address || !ssn) {
        throw new Error('Nom complet, adresse et NAS/SSN sont obligatoires.');
      }

      if (id) {
        const client = this.getClient(id);
        if (!client) throw new Error('Client introuvable.');
        client.fullName = fullName;
        client.address = address;
        client.ssn = ssn;
        client.registeredAt = registeredAt;
        this.commit();
        return client;
      }

      const created = { id: uid('cl'), fullName, address, ssn, registeredAt };
      this.state.clients.unshift(created);
      this.commit();
      return created;
    }

    deleteClient(id) {
      const client = this.getClient(id);
      if (!client) throw new Error('Client introuvable.');
      for (const res of this.state.reservations) {
        if (res.clientId === id) {
          res.archivedFlags = { ...(res.archivedFlags || {}), client: true };
        }
      }
      for (const rent of this.state.rentals) {
        if (rent.clientId === id) {
          rent.archivedFlags = { ...(rent.archivedFlags || {}), client: true };
        }
      }
      this.state.clients = this.state.clients.filter((c) => c.id !== id);
      this.commit();
    }

    // ---- CRUD: Employees ----
    saveEmployee(data, id = null) {
      const fullName = (data.fullName || '').trim();
      const address = (data.address || '').trim();
      const ssn = (data.ssn || '').trim();
      const role = (data.role || '').trim();
      const hotelId = data.hotelId || null;
      if (!fullName || !address || !ssn || !role) {
        throw new Error('Nom complet, adresse, NAS/SSN et rôle sont obligatoires.');
      }

      if (id) {
        const emp = this.getEmployee(id);
        if (!emp) throw new Error('Employé introuvable.');
        emp.fullName = fullName;
        emp.address = address;
        emp.ssn = ssn;
        emp.role = role;
        emp.hotelId = hotelId;
        this.commit();
        return emp;
      }

      const created = { id: uid('emp'), fullName, address, ssn, role, hotelId };
      this.state.employees.push(created);
      this.commit();
      return created;
    }

    deleteEmployee(id) {
      const emp = this.getEmployee(id);
      if (!emp) throw new Error('Employé introuvable.');
      for (const rent of this.state.rentals) {
        if (rent.employeeId === id) {
          rent.archivedFlags = { ...(rent.archivedFlags || {}), employee: true };
        }
      }
      for (const h of this.state.hotels) {
        if (h.managerId === id) h.managerId = null;
      }
      this.state.employees = this.state.employees.filter((e) => e.id !== id);
      this.commit();
    }

    // ---- Analytics View 1: Available rooms per zone ----
    getAvailableRoomsByZone(checkIn, checkOut) {
      const hotelMap = Object.fromEntries(this.state.hotels.map((h) => [h.id, h]));
      const byZone = {};

      for (const h of this.state.hotels) {
        if (!byZone[h.zone]) {
          byZone[h.zone] = { zone: h.zone, hotels: 0, totalRooms: 0, availableRooms: 0, occupiedRooms: 0 };
        }
        byZone[h.zone].hotels += 1;
      }

      const validDates = checkIn && checkOut && checkOut > checkIn;
      for (const r of this.state.rooms) {
        const h = hotelMap[r.hotelId];
        if (!h) continue;
        const entry = byZone[h.zone];
        entry.totalRooms += 1;
        const avail = validDates ? this.isRoomAvailable(r.id, checkIn, checkOut) : true;
        if (avail) entry.availableRooms += 1;
        else entry.occupiedRooms += 1;
      }

      return Object.values(byZone)
        .map((z) => ({
          ...z,
          availabilityRate: z.totalRooms ? Math.round((z.availableRooms / z.totalRooms) * 100) : 0,
        }))
        .sort((a, b) => b.availableRooms - a.availableRooms || a.zone.localeCompare(b.zone, 'fr'));
    }

    // ---- Analytics View 2: Total capacity of rooms in an hotel ----
    getHotelCapacityReport(hotelId) {
      const hotel = this.getHotel(hotelId);
      if (!hotel) return null;
      const chain = this.getChain(hotel.chainId);
      const manager = hotel.managerId ? this.getEmployee(hotel.managerId) : null;
      const rooms = this.state.rooms.filter((r) => r.hotelId === hotelId);
      const capMap = window.EH_CONSTANTS.CAPACITY_PERSONS;

      let totalPersons = 0;
      let totalWithExtraBeds = 0;
      let priceSum = 0;
      let areaSum = 0;
      const breakdown = {};

      for (const r of rooms) {
        const persons = capMap[r.capacity] || 2;
        totalPersons += persons;
        totalWithExtraBeds += persons + (r.extraBed ? 1 : 0);
        priceSum += r.price;
        areaSum += r.area;

        if (!breakdown[r.capacity]) {
          breakdown[r.capacity] = { capacity: r.capacity, count: 0, persons: 0, withExtra: 0 };
        }
        breakdown[r.capacity].count += 1;
        breakdown[r.capacity].persons += persons;
        breakdown[r.capacity].withExtra += persons + (r.extraBed ? 1 : 0);
      }

      const order = ['Simple', 'Double', 'Triple', 'Suite', 'Penthouse'];
      const breakdownList = Object.values(breakdown).sort(
        (a, b) => order.indexOf(a.capacity) - order.indexOf(b.capacity)
      );

      return {
        hotel,
        chain,
        manager,
        roomCount: rooms.length,
        totalPersons,
        totalWithExtraBeds,
        avgPrice: rooms.length ? Math.round(priceSum / rooms.length) : 0,
        avgArea: rooms.length ? Math.round(areaSum / rooms.length) : 0,
        breakdown: breakdownList,
        rooms,
      };
    }
  }

  window.EH_UTILS = { todayIso, calcNights, datesOverlap };
  window.store = new EHotelsStore();
})();
