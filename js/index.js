function randomInt(min, max) {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomUniqueInt(min, max, n) {
	if (n > max - min + 1) {
		throw new Error(
			"Нельзя сгенерировать больше чисел, чем доступно в диапазоне"
		);
	}

	const numbers = new Set();
	const rangeSize = max - min + 1;

	while (numbers.size < n) {
		const randomNum = Math.floor(Math.random() * rangeSize) + min;
		numbers.add(randomNum);
	}

	return Array.from(numbers);
}

/**
 * Основной класс игры, управляющий всей логикой и состоянием
 * @class
 */
class Game {
	// Общие константы, согласно ТЗ
	#size_room = [3, 8];
	#count_ways = [3, 5];
	#count_rooms = [5, 10];
	#count_enemy = [10, 10];
	#count_potion = [10, 10];
	#count_swords = [2, 2];
	#height;
	#weight;

	/**
	 * Создает экземпляр игры
	 * @constructor
	 */
	constructor() {
		this._field = document.querySelector(".field");
		this._score_field = document.querySelector("#score");
		this._floor_field = document.querySelector("#floor");
		this._sword_field = document.querySelector("#count_sword");
		this._potion_field = document.querySelector("#count_potion");
		this._modal = document.querySelector("#finish");

		this.hero = null;
		this.gameStatus = "";
		this.score = 0;
		this.floor = 1;
		this.sword_score = 0;
		this.potion_score = 0;

		this.#setupControls();
	}

	#setupControls() {
		document.addEventListener("keydown", (e) => {
			if (this.gameStatus !== "Active" || !this.hero) return;

			switch (e.key.toLowerCase()) {
				// 8
				case "ц":
				case "w":
					this.moveHero(0, -1);
					break;
				case "ф":
				case "a":
					this.moveHero(-1, 0);
					break;
				case "ы":
				case "s":
					this.moveHero(0, 1);
					break;
				case "в":
				case "d":
					this.moveHero(1, 0);
					break;
				// 9
				case " ":
					this.heroAttack();
					break;
			}
		});

		const finish = (e) => {
			this._modal.classList.remove("modal--active");
			this._modal.removeAttribute("data-status");
			this.init();
		};
		document.querySelectorAll("#restart").forEach((item) => {
			item.addEventListener("click", finish);
		});

		document.querySelector("#continue").addEventListener("click", finish);
	}

	// 1
	/**
	 * Инициализирует игровое поле и сущности
	 * @param {number} rows - Количество строк карты
	 * @param {number} cols - Количество столбцов карты
	 * @returns {void}
	 */
	init(rows = 24, cols = 40) {
		const root = document.documentElement;
		root.style.setProperty("--count_cols", cols);
		root.style.setProperty("--count_rows", rows);

		this.entities = [];
		this.enemies = [];
		this.#height = rows;
		this.#weight = cols;

		if (["Over", "Active"].includes(this.gameStatus)) {
			this.score = 0;
			this.floor = 1;
			this.sword_score = 0;
			this.potion_score = 0;
			this.entities = [];
			this.enemies = [];
			this.hero = null;
		} else if (this.gameStatus == "Win") {
			this.entities = [];
			this.floor += 1;
			this.score += 10 * (this.floor - 1);
		}

		// 2
		this.map = Array.from({ length: rows }, () => Array(cols).fill("W"));

		// 4
		this.#genegateWay(randomInt(...this.#count_ways), true);
		this.#genegateWay(randomInt(...this.#count_ways), false);

		// 3
		this.#genegateRoom(randomInt(...this.#count_rooms));

		// 5
		this.#generateEntiti(randomInt(...this.#count_potion), "HP");
		this.#generateEntiti(randomInt(...this.#count_swords), "SW");
		// 6
		this.#generateEntiti(1, "P", this.hero);
		// 7
		this.#generateEntiti(randomInt(...this.#count_enemy), "E");

		// дополнительная реализация возрастания сложности
		if (this.floor > 1) {
			const sword_buff = new Sword(0, 0);
			const health_buff = new Potion(0, 0);
			for (const enemy of this.enemies) {
				for (let i = 0; i < this.floor; i++) {
					enemy.takeBuff(sword_buff);
					enemy.takeBuff(health_buff);
				}
			}
		}

		this.gameStatus = "Active";
		// генерация dom
		this.#fillMap();
	}

	/**
	 * Передвижение основного персонажа на поле
	 * @param {number} dx - Смещение по X
	 * @param {number} dy - Смещение по Y
	 * @returns {void}
	 */
	moveHero(dx, dy) {
		const newX = this.hero.x + dx;
		const newY = this.hero.y + dy;

		if (this.#isValidMove(newX, newY)) {
			const targetEntity = this.#getEntityAt(newX, newY);

			// 12, 13
			if (
				targetEntity instanceof Potion ||
				targetEntity instanceof Sword
			) {
				this.hero.takeBuff(targetEntity);
				if (targetEntity instanceof Potion) {
					this.potion_score += 1;
				} else {
					this.sword_score += 1;
				}

				this.entities = this.entities.filter((e) => e !== targetEntity);
			}

			this.moveEntity(this.hero, newX, newY);
			this.nextMove();
		}
	}

	/**
	 * Передвижение сущности по карте
	 * @param {Person} entity - Перемещаемая сущность
	 * @param {number} newX - Новая позиция X
	 * @param {number} newY - Новая позиция Y
	 * @returns {void}
	 */
	moveEntity(entity, newX, newY) {
		this.map[entity.y][entity.x] = "R";

		entity.move(newX, newY);

		this.map[newY][newX] = entity.type_entity;
	}

	/**
	 * Выполнение атаки персонажа
	 * @returns {boolean} true если герой совершил атаку хотябы по 1 персоне
	 */
	heroAttack() {
		let attacked = false;
		const directions = [
			{ dx: -1, dy: -1 },
			{ dx: 0, dy: -1 },
			{ dx: 1, dy: -1 },
			{ dx: -1, dy: 0 },
			{ dx: 1, dy: 0 },
			{ dx: -1, dy: 1 },
			{ dx: 0, dy: 1 },
			{ dx: 1, dy: 1 },
		];

		for (const dir of directions) {
			const targetX = this.hero.x + dir.dx;
			const targetY = this.hero.y + dir.dy;

			if (
				targetX >= 0 &&
				targetX < this.#weight &&
				targetY >= 0 &&
				targetY < this.#height
			) {
				const enemy = this.enemies.find(
					(e) => e.x === targetX && e.y === targetY
				);
				if (enemy) {
					this.hero.dealDamage(enemy);
					attacked = true;

					let tile = this._field.querySelector(
						`[data-entity-id="${this.#getEntityId(enemy)}"]`
					);

					tile.style.setProperty("--health", enemy.health);

					if (enemy.health <= 0) {
						this.score += this.floor * 1;
						this.removeEntity(enemy);
						if (!this.enemies.length) {
							this.gameStatus = "Win";
						}
					}
				}
			}
		}

		if (attacked) {
			this.nextMove();
		}
	}

	/**
	 * Уничтожение сущности на карте
	 * @param {GameEntity} entity - Удаляемая сущность
	 * @returns {void}
	 */
	removeEntity(entity) {
		this.entities = this.entities.filter((e) => e !== entity);
		this.enemies = this.enemies.filter((e) => e !== entity);
		this.map[entity.y][entity.x] = "R";
	}

	/**
	 * Генерация коридоров на карте
	 * @param {number} count - количество коридоров
	 * @param {boolean} isHorizont - если true - создает коридоры по горизонтале, иначе по вертикали
	 * @returns {void}
	 */
	#genegateWay(count, isHorizont = true) {
		const maxIndex = isHorizont ? this.#height - 1 : this.#weight - 1;
		const list_ways = randomUniqueInt(0, maxIndex, count);

		for (const target of list_ways) {
			if (isHorizont) {
				for (let j = 0; j < this.#weight; j++) {
					this.map[target][j] = "R";
				}
			} else {
				for (let i = 0; i < this.#height; i++) {
					this.map[i][target] = "R";
				}
			}
		}
	}

	/**
	 * Генерация комнат на карте
	 * @param {number} count - количество комнат
	 * @returns {void}
	 */
	#genegateRoom(count) {
		for (let i = 0; i < count; i++) {
			// 3.2 случайны размер
			let w_size = randomInt(...this.#size_room);
			let h_size = randomInt(...this.#size_room);

			// 3.1 прямоугольники
			h_size = w_size == h_size ? h_size - 1 : h_size;

			let x_pos = randomInt(0, this.#weight - w_size);
			let y_pos = randomInt(0, this.#height - h_size);

			if (this.#touchesR(x_pos, y_pos, w_size, h_size)) {
				for (let roomY = y_pos; roomY < y_pos + h_size; roomY++) {
					for (let roomX = x_pos; roomX < x_pos + w_size; roomX++) {
						if (roomY < this.#height && roomX < this.#weight) {
							this.map[roomY][roomX] = "R";
						}
					}
				}
			}
		}
	}

	/**
	 * Проверка области на наличие коридора (блок - 'R') вокруг
	 * @param {number} x - левая верхняя координата по X
	 * @param {number} y - левая верхняя координата по Y
	 * @param {number} w - ширина области
	 * @param {number} h - высота области
	 * @returns {boolean} true - если коридор соседствует с областью
	 */
	#touchesR(x, y, w, h) {
		// Верхняя граница
		if (y > 0) {
			const topRow = this.map[y - 1];
			for (let checkX = x, endX = x + w; checkX < endX; checkX++) {
				if (checkX < this.#weight && topRow[checkX] === "R")
					return true;
			}
		}

		// Нижняя граница
		if (y + h < this.#height) {
			const bottomRow = this.map[y + h];
			for (let checkX = x, endX = x + w; checkX < endX; checkX++) {
				if (checkX < this.#weight && bottomRow[checkX] === "R")
					return true;
			}
		}

		// Левая граница
		if (x > 0) {
			for (let checkY = y, endY = y + h; checkY < endY; checkY++) {
				if (checkY < this.#height && this.map[checkY][x - 1] === "R")
					return true;
			}
		}

		// Правая граница
		if (x + w < this.#weight) {
			for (let checkY = y, endY = y + h; checkY < endY; checkY++) {
				if (checkY < this.#height && this.map[checkY][x + w] === "R")
					return true;
			}
		}

		// Комната
		for (let checkY = y, endY = y + h; checkY < endY; checkY++) {
			if (checkY >= this.#height) break;
			const row = this.map[checkY];
			for (let checkX = x, endX = x + w; checkX < endX; checkX++) {
				if (checkX < this.#weight && row[checkX] === "R") return true;
			}
		}

		return false;
	}

	/**
	 * Генерация сущности на карте
	 * @param {number} count - количество сущностей
	 * @param {string} type_obj - тип сущности
	 * @param {Person} exist_entity - если сущность уже существует - она будет
	 * помещена по новым координатам, без создания нового экземпляра
	 * @returns {void}
	 */
	#generateEntiti(count, type_obj = "E", exist_entity = null) {
		let created = 0;
		while (created < count) {
			let x_pos = randomInt(0, this.#weight - 1);
			let y_pos = randomInt(0, this.#height - 1);

			if (this.map[y_pos][x_pos] == "R") {
				this.map[y_pos][x_pos] = type_obj;

				let entity;
				if (exist_entity) {
					entity = exist_entity;
					entity.move(x_pos, y_pos);
				} else {
					switch (type_obj) {
						case "P":
							entity = new Hero(x_pos, y_pos);
							this.hero = entity;
							break;
						case "E":
							entity = new Enemy(x_pos, y_pos);
							this.enemies.push(entity);
							break;
						case "HP":
							entity = new Potion(x_pos, y_pos);
							break;
						case "SW":
							entity = new Sword(x_pos, y_pos);
							break;
					}
				}
				this.entities.push(entity);
				created++;
			}
		}
	}

	/**
	 * Заполнение карты сущностями
	 * @returns {void}
	 */
	#fillMap() {
		if (this.gameStatus === "Over") {
			this._modal.dataset.status = "over";
			this._modal.classList.add("modal--active");
			return;
		} else if (this.gameStatus === "Win") {
			this._modal.dataset.status = "win";
			this._modal.classList.add("modal--active");
			return;
		}
		this._field.innerHTML = "";
		let list_objects = [];

		for (let i = 0; i < this.#height; i++) {
			for (let j = 0; j < this.#weight; j++) {
				let new_tile = document.createElement("div");

				const entity = this.#getEntityAt(j, i);
				const cellType = entity ? entity.type_entity : this.map[i][j];

				switch (cellType) {
					case "R":
						new_tile.classList.add("tile");
						break;
					case "E":
						new_tile.classList.add("tileE");
						new_tile.dataset.entityId = this.#getEntityId(entity);
						new_tile.style.setProperty("--health", entity.health);
						break;
					case "HP":
						new_tile.classList.add("tileHP");
						new_tile.dataset.entityId = this.#getEntityId(entity);
						break;
					case "P":
						new_tile.classList.add("tileP");
						new_tile.dataset.entityId = this.#getEntityId(entity);
						new_tile.style.setProperty("--health", entity.health);
						break;
					case "SW":
						new_tile.classList.add("tileSW");
						new_tile.dataset.entityId = this.#getEntityId(entity);
						break;
					case "W":
						new_tile.classList.add("tileW");
						break;
					default:
						throw "Неизвестный объект на поле";
				}

				list_objects.push(new_tile);
			}
		}

		this._score_field.textContent = this.score;
		this._sword_field.textContent = this.sword_score;
		this._potion_field.textContent = this.potion_score;

		this._field.append(...list_objects);
		this.centerOnHero();
	}

	/**
	 * Проверка возможности атаки героя
	 * @param {Enemy} enemy - количество сущностей
	 * @returns {boolean} может ли сущность атаковать или нет
	 */
	#canAttackHero(enemy) {
		return (
			Math.abs(enemy.x - this.hero.x) +
				Math.abs(enemy.y - this.hero.y) ===
			1
		);
	}

	/**
	 * Проверка возможности перехода на координаты
	 * @param {number} x - координата X
	 * @param {number} y - координата Y
	 * @returns {boolean} можно или нельзя переходить в точку
	 */
	#isValidMove(x, y) {
		// Проверка границ
		if (x < 0 || x >= this.#weight || y < 0 || y >= this.#height) {
			return false;
		}

		const cellType = this.map[y][x];

		// Проверка типа клетки
		if (!["R", "HP", "SW"].includes(cellType)) {
			return false;
		}

		return true;
	}

	/**
	 * Получение сущности по ее координатам
	 * @param {number} x - координата X
	 * @param {number} y - координата Y
	 * @returns {GameEntity | null} Найденная сущность или null
	 */
	#getEntityAt(x, y) {
		let entities_ = this.entities.filter(
			(entity) => entity.x === x && entity.y === y
		);
		return entities_.length === 1
			? entities_[0]
			: entities_.find((item) => item.type_entity === "E");
	}

	/**
	 * Получение индекса сущности
	 * @param {GameEntity} entity - искомая сущность
	 * @returns {number} индекс сущности
	 */
	#getEntityId(entity) {
		return this.entities.indexOf(entity);
	}

	/**
	 * Переход хода от пользователя к AI
	 * @returns {void}
	 */
	nextMove() {
		if (this.hero.health <= 0) {
			this.gameStatus = "Over";
			return;
		}

		this.hero.recoveryHP();

		this.enemies.forEach((enemy) => {
			this.moveEnemyAI(enemy);
			enemy.recoveryHP();
		});

		if (this.hero.health <= 0) {
			this.gameStatus = "Over";
		}

		this.#fillMap();
	}

	// 11
	/**
	 * Выполнение действия врага
	 * @param {Enemy} enemy - сущность, выполняющая действие
	 * @returns {void}
	 */
	moveEnemyAI(enemy) {
		// 10
		if (this.#canAttackHero(enemy)) {
			this.enemyAttackHero(enemy);
			return;
		}

		if (this.#canSeeHero(enemy)) {
			this.moveTowardsHero(enemy);
		} else {
			const directions = [
				{ dx: 0, dy: -1 },
				{ dx: 1, dy: 0 },
				{ dx: 0, dy: 1 },
				{ dx: -1, dy: 0 },
			];

			const randomDir =
				directions[Math.floor(Math.random() * directions.length)];
			const newX = enemy.x + randomDir.dx;
			const newY = enemy.y + randomDir.dy;

			// не баг, а фича. пусть enemy поразмышляет о смысле жизни, если не удалось пройти в стену
			if (this.#isValidMove(newX, newY)) {
				this.moveEntity(enemy, newX, newY);
			}
		}
	}

	// 11
	/**
	 * Выполнение движения врага к пользователю
	 * @param {Enemy} enemy - сущность, которая движеться к пользователю
	 * @returns {void}
	 */
	moveTowardsHero(enemy) {
		const rawDx = this.hero.x - enemy.x;
		const rawDy = this.hero.y - enemy.y;

		const dx = Math.abs(rawDx);
		const dy = Math.abs(rawDy);

		const newX = enemy.x + Math.sign(rawDx);
		const newY = enemy.y + Math.sign(rawDy);

		if (dx > dy) {
			if (this.#isValidMove(newX, enemy.y)) {
				this.moveEntity(enemy, newX, enemy.y);
				return;
			}
		} else if (dy > dx) {
			if (this.#isValidMove(enemy.x, newY)) {
				this.moveEntity(enemy, enemy.x, newY);
				return;
			}
		} else {
			if (Math.random() > 0.5) {
				if (this.#isValidMove(newX, enemy.y)) {
					this.moveEntity(enemy, newX, enemy.y);
					return;
				}
			} else {
				if (this.#isValidMove(enemy.x, newY)) {
					this.moveEntity(enemy, enemy.x, newY);
					return;
				}
			}
		}
	}

	// 10
	/**
	 * Выполнение атаки врагом пользователя
	 * @param {Enemy} enemy - сущность, которая атакует пользователя
	 * @returns {void}
	 */
	enemyAttackHero(enemy) {
		enemy.dealDamage(this.hero);

		const heroTile = this._field.querySelector(".tileP");
		if (heroTile) {
			heroTile.style.setProperty("--health", this.hero.health);
		}
	}

	/**
	 * Проверка видимости врагом пользователя
	 * @param {Enemy} enemy - сущность, которая выполняет поиск
	 * @returns {boolean} виден ли пользователь в радиусе врага
	 */
	#canSeeHero(enemy) {
		if (
			Math.abs(enemy.x - this.hero.x) + Math.abs(enemy.y - this.hero.y) >
			enemy.vision
		)
			return false;
		return this.#canSeeDDA(enemy.x, enemy.y, this.hero.x, this.hero.y);
	}

	/**
	 * Проверяет видимость между двумя точками с помощью DDA алгоритма
	 * @param {number} x1 - координата X врага
	 * @param {number} y1 - координата Y врага
	 * @param {number} x2 - координата X пользователя
	 * @param {number} y2 - координата Y пользователя
	 * @returns {boolean} true если есть прямая видимость
	 */
	#canSeeDDA(x1, y1, x2, y2) {
		let dx = Math.abs(x2 - x1);
		let dy = Math.abs(y2 - y1);

		if (dx === 0) {
			const minY = Math.min(y1, y2);
			const maxY = Math.max(y1, y2);
			for (let y = minY + 1; y < maxY; y++) {
				if (this.map[y][x1] === "W") return false;
			}
			return true;
		}

		if (dy === 0) {
			const minX = Math.min(x1, x2);
			const maxX = Math.max(x1, x2);
			for (let x = minX + 1; x < maxX; x++) {
				if (this.map[y1][x] === "W") return false;
			}
			return true;
		}

		const steps = Math.max(dx, dy);
		const xInc = (x2 - x1) / steps;
		const yInc = (y2 - y1) / steps;

		let prevX = x1;
		let prevY = y1;
		let x = x1 + xInc;
		let y = y1 + yInc;
		for (let i = 0; i < steps; i++) {
			const cellX = Math.round(x);
			const cellY = Math.round(y);
			if (this.map[cellY][cellX] === "W") return false;

			if (prevX !== cellX && prevY !== cellY) {
				if (this.map[prevY][cellX] === "W") return false;
				if (this.map[cellY][prevX] === "W") return false;
			}

			prevX = cellX;
			prevY = cellY;
			x += xInc;
			y += yInc;
		}

		return true;
	}

	/**
	 * центрирование камеры на персонаже пользователя
	 * @returns {void}
	 */
	centerOnHero() {
		this._field.querySelector(".tileP").scrollIntoView({
			behavior: "smooth",
			block: "center",
			inline: "center",
		});
	}
}

class GameEntity {
	/**
	 * Создает игровую сущность
	 * @param {number} x - X координата
	 * @param {number} y - Y координата
	 * @param {string} type_entity - Тип сущности
	 */
	constructor(x, y, type_entity) {
		this.x = x;
		this.y = y;
		this.type_entity = type_entity;
		this.isBuff = false;
	}
}

class Sword extends GameEntity {
	/**
	 * Создает игровую сущность меча
	 * @param {number} x - X координата
	 * @param {number} y - Y координата
	 */
	constructor(x, y) {
		super(x, y, "SW");
		this.isBuff = true;
		this.buffs = {
			attack_buff: 15,
		};
	}
}

class Potion extends GameEntity {
	/**
	 * Создает игровую сущность зелья здоровья
	 * @param {number} x - X координата
	 * @param {number} y - Y координата
	 */
	constructor(x, y) {
		super(x, y, "HP");
		this.isBuff = true;
		this.buffs = {
			health: 15,
			recovery_buff: 3,
		};
	}
}

class Person extends GameEntity {
	/**
	 * Создает игровую сущность персонажа
	 * @param {number} x - X координата
	 * @param {number} y - Y координата
	 * @param {string} type_entity - Тип персонажа
	 */
	constructor(x, y, type_entity) {
		super(x, y, type_entity);
		this.health = 100;
		this.attack = 10;
		this.recovery = 1;
		this.attack_buff = 0;
		this.recovery_buff = 0;
		this.recover_delay = 0;
	}

	/**
	 * Получает урон
	 * @param {number} damage - Количество урона
	 * @returns {number} Текущее здоровье после получения урона
	 */
	takeDamage(damage) {
		this.health -= damage;
		this.recover_delay = 3;
		if (this.health <= 0) {
			this.health = 0;
		}
		return this.health;
	}

	/**
	 * Наносит урон цели
	 * @param {Person} target - Цель для атаки
	 * @returns {boolean} true если урон успешно нанесен
	 * @throws {Error} Если цель не является Person
	 */
	dealDamage(entity) {
		if (entity instanceof Person) {
			entity.takeDamage(this.attack + this.attack_buff);
			return true;
		}
		return false;
	}

	/**
	 * Восстанавливает свое здоровье
	 * @returns {void} true если урон успешно нанесен
	 */
	recoveryHP() {
		if (!this.recover_delay) {
			this.health = Math.min(
				100,
				this.health + this.recovery + this.recovery_buff
			);
		}
	}

	// 12, 13
	/**
	 * Получение улучшений
	 * @param {GameEntity} buffEntity - игровая сущность
	 * @returns {void}
	 */
	takeBuff(buffEntity) {
		if (!buffEntity.isBuff) return;
		Object.keys(buffEntity.buffs).map((key) => {
			if (key === "health") {
				this.health = Math.min(
					100,
					this.health + buffEntity.buffs[key]
				);
			} else {
				this[key] += buffEntity.buffs[key];
			}
		});
	}

	/**
	 * Передвижение персонажа
	 * @param {number} x - новая X координата
	 * @param {number} y - новая Y координата
	 * @returns {void}
	 */
	move(x, y) {
		this.x = x;
		this.y = y;
		if (this.recover_delay) {
			this.recover_delay -= 1;
		}
	}
}

class Hero extends Person {
	/**
	 * Создает игровую сущность персонажа типа герой (персонаж пользователя)
	 * @param {number} x - X координата
	 * @param {number} y - Y координата
	 */
	constructor(x, y) {
		super(x, y, "P");
		this.attack = 25;
		this.recovery = 3;
	}
}

class Enemy extends Person {
	/**
	 * Создает игровую сущность персонажа типа враг
	 * @param {number} x - X координата
	 * @param {number} y - Y координата
	 */
	constructor(x, y) {
		super(x, y, "E");
		this.vision = 3;
	}
}

var game = new Game();
game.init();
