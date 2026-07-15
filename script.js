/* ==========================================================================
   NEO TASK - APPLICATION LIFECYCLE, STATS ENGINE, SYNTH AND DYNAMICS
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // --- State Variables ---
    let tasks = [];
    let categories = [];
    let activeFilter = 'all'; // 'all', 'today', 'starred', 'overdue' or a category ID
    let activeStatus = 'all'; // 'all', 'pending', 'completed'
    let searchQuery = '';
    let sortMode = 'date-asc'; // 'date-asc', 'date-desc', 'priority-desc', 'priority-asc', 'alphabetical-asc', 'alphabetical-desc'
    let draftSubtasks = []; // Subtasks currently being edited/added in task modal
    
    let isSoundEnabled = true;
    let audioCtx = null;
    let notificationPermission = false;
    
    // Undo deletion cache
    let deletedTaskCache = null;
    let toastTimeout = null;

    // --- DOM Elements ---
    const body = document.body;
    const sidebarToggleBtn = document.getElementById('sidebar-toggle');
    const sidebarCloseBtn = document.getElementById('sidebar-close');
    const appSidebar = document.getElementById('app-sidebar');
    
    const viewAllBtn = document.getElementById('view-all');
    const viewTodayBtn = document.getElementById('view-today');
    const viewStarredBtn = document.getElementById('view-starred');
    const viewOverdueBtn = document.getElementById('view-overdue');
    const sidebarCategoriesList = document.getElementById('sidebar-categories-list');
    const addListBtn = document.getElementById('add-list-btn');
    
    const soundToggleBtn = document.getElementById('sound-toggle');
    const iconSoundOn = soundToggleBtn.querySelector('.icon-sound-on');
    const iconSoundOff = soundToggleBtn.querySelector('.icon-sound-off');
    
    const themeBtn = document.getElementById('theme-btn');
    const themeMenu = document.getElementById('theme-menu');
    const themeOpts = document.querySelectorAll('.theme-opt');
    
    const currentListTitle = document.getElementById('current-list-title');
    const currentListDesc = document.getElementById('current-list-desc');
    
    // Performance stats
    const completionBar = document.getElementById('completion-bar');
    const completionPercentage = document.getElementById('completion-percentage');
    const statCompleted = document.getElementById('stat-completed');
    const statTotal = document.getElementById('stat-total');
    
    const searchInput = document.getElementById('search-input');
    const sortSelect = document.getElementById('sort-select');
    const filterPillsContainer = document.getElementById('filter-pills-container');
    const pills = document.querySelectorAll('.pill');
    
    const taskListContainer = document.getElementById('task-list-container');
    const emptyStateVisual = document.getElementById('empty-state-visual');
    const emptyAddBtn = document.getElementById('empty-add-btn');
    const floatingAddBtn = document.getElementById('floating-add-btn');
    
    // Task Modal
    const taskModal = document.getElementById('task-modal');
    const taskForm = document.getElementById('task-form');
    const taskIdInput = document.getElementById('task-id');
    const modalTaskTitle = document.getElementById('modal-task-title');
    const taskTitleInput = document.getElementById('task-title-input');
    const taskDescInput = document.getElementById('task-desc-input');
    const taskDateInput = document.getElementById('task-date-input');
    const taskTimeInput = document.getElementById('task-time-input');
    const taskPrioritySelect = document.getElementById('task-priority-select');
    const taskListSelect = document.getElementById('task-list-select');
    const modalTaskDelete = document.getElementById('modal-task-delete');
    const modalTaskCancel = document.getElementById('modal-task-cancel');
    const modalTaskClose = document.getElementById('modal-task-close');
    
    // Subtasks drafting inside Modal
    const subtaskQuickInput = document.getElementById('subtask-quick-input');
    const subtaskAddBtn = document.getElementById('subtask-add-btn');
    const subtaskDraftList = document.getElementById('subtask-draft-list');
    
    // List Modal
    const listModal = document.getElementById('list-modal');
    const listForm = document.getElementById('list-form');
    const listNameInput = document.getElementById('list-name-input');
    const listModalClose = document.getElementById('modal-list-close');
    const listModalCancel = document.getElementById('modal-list-cancel');
    const listIconPicker = document.getElementById('list-icon-picker');
    const listColorPicker = document.getElementById('list-color-picker');
    
    const toastContainer = document.getElementById('toast-container');
    
    // Canvas Confetti
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    let confettiParticles = [];
    let confettiAnimationId = null;

    // --- Audio Synthesizer (Web Audio API) ---
    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    // Toggle Sound Button
    soundToggleBtn.addEventListener('click', () => {
        isSoundEnabled = !isSoundEnabled;
        if (isSoundEnabled) {
            initAudio();
            iconSoundOn.classList.remove('hidden');
            iconSoundOff.classList.add('hidden');
            playSynthSound('click');
            requestNotificationPermission();
        } else {
            iconSoundOn.classList.add('hidden');
            iconSoundOff.classList.remove('hidden');
        }
        localStorage.setItem('neo-task-sound', isSoundEnabled);
    });

    // Load sound settings
    const savedSound = localStorage.getItem('neo-task-sound');
    if (savedSound === 'false') {
        isSoundEnabled = false;
        iconSoundOn.classList.add('hidden');
        iconSoundOff.classList.remove('hidden');
    }

    function playSynthSound(type) {
        if (!isSoundEnabled) return;
        try {
            initAudio();
            const now = audioCtx.currentTime;
            
            if (type === 'click') {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                
                osc.type = 'sine';
                osc.frequency.setValueAtTime(600, now);
                osc.frequency.exponentialRampToValueAtTime(150, now + 0.08);
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.start(now);
                osc.stop(now + 0.08);
            } 
            else if (type === 'complete') {
                // Happy arpeggio
                const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
                freqs.forEach((freq, idx) => {
                    const osc = audioCtx.createOscillator();
                    const gain = audioCtx.createGain();
                    osc.connect(gain);
                    gain.connect(audioCtx.destination);
                    
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.06);
                    gain.gain.setValueAtTime(0.1, now + idx * 0.06);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);
                    osc.start(now + idx * 0.06);
                    osc.stop(now + idx * 0.06 + 0.3);
                });
            } 
            else if (type === 'alert') {
                // Warning beep
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.setValueAtTime(660, now + 0.12);
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.start(now);
                osc.stop(now + 0.3);
            }
        } catch (e) {
            console.warn('AudioContext failed to play synth:', e);
        }
    }

    // --- Desktop Notifications API ---
    function requestNotificationPermission() {
        if ('Notification' in window) {
            if (Notification.permission === 'default') {
                Notification.requestPermission().then(permission => {
                    notificationPermission = (permission === 'granted');
                });
            } else {
                notificationPermission = (Notification.permission === 'granted');
            }
        }
    }
    // Initialize permissions
    requestNotificationPermission();

    function triggerSystemNotification(title, text) {
        if (notificationPermission && 'Notification' in window) {
            new Notification(title, {
                body: text,
                icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23ff007f"><path d="M19,3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M19,5V19H5V5H19M7,7V9H17V7H7M7,11V13H17V11H7M7,15V17H14V15H7Z"/></svg>'
            });
        }
    }

    // --- Canvas Confetti Particle System ---
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    class Confetti {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * -40 - 10;
            this.size = Math.random() * 8 + 5;
            this.speedY = Math.random() * 4 + 3;
            this.speedX = Math.random() * 4 - 2;
            this.rotation = Math.random() * 360;
            this.rotationSpeed = Math.random() * 6 - 3;
            this.opacity = 1;
            this.color = `hsl(${Math.random() * 360}, 90%, 65%)`;
        }
        update() {
            this.y += this.speedY;
            this.x += this.speedX;
            this.rotation += this.rotationSpeed;
            if (this.y > canvas.height * 0.7) {
                this.opacity -= 0.02;
            }
        }
        draw() {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate((this.rotation * Math.PI) / 180);
            ctx.fillStyle = this.color;
            ctx.globalAlpha = Math.max(0, this.opacity);
            ctx.shadowBlur = 4;
            ctx.shadowColor = this.color;
            ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
            ctx.restore();
        }
    }

    function runConfettiTrigger() {
        confettiParticles = [];
        for (let i = 0; i < 70; i++) {
            confettiParticles.push(new Confetti());
        }
        if (confettiAnimationId) cancelAnimationFrame(confettiAnimationId);
        animateConfetti();
    }

    function animateConfetti() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let active = false;
        confettiParticles.forEach(p => {
            p.update();
            p.draw();
            if (p.opacity > 0 && p.y < canvas.height) active = true;
        });

        if (active) {
            confettiAnimationId = requestAnimationFrame(animateConfetti);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    // --- Theme Controller ---
    const savedTheme = localStorage.getItem('neo-task-theme') || 'cyberpunk';
    applyTheme(savedTheme);

    themeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        themeMenu.classList.toggle('show');
        playSynthSound('click');
        themeBtn.setAttribute('aria-expanded', themeMenu.classList.contains('show'));
    });

    document.addEventListener('click', () => {
        themeMenu.classList.remove('show');
        themeBtn.setAttribute('aria-expanded', 'false');
    });

    themeOpts.forEach(opt => {
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            const theme = opt.getAttribute('data-theme');
            applyTheme(theme);
            themeMenu.classList.remove('show');
            themeBtn.setAttribute('aria-expanded', 'false');
            playSynthSound('click');
        });
    });

    function applyTheme(theme) {
        body.className = '';
        body.classList.add(`theme-${theme}`);
        localStorage.setItem('neo-task-theme', theme);
        
        themeOpts.forEach(opt => {
            if (opt.getAttribute('data-theme') === theme) {
                opt.classList.add('active');
            } else {
                opt.classList.remove('active');
            }
        });
    }

    // --- Sidebar Menu Controls ---
    sidebarToggleBtn.addEventListener('click', () => {
        appSidebar.classList.add('active');
        playSynthSound('click');
    });

    sidebarCloseBtn.addEventListener('click', () => {
        appSidebar.classList.remove('active');
        playSynthSound('click');
    });

    // --- Local Storage Management ---
    function saveToLocalStorage() {
        localStorage.setItem('neo-tasks-list', JSON.stringify(tasks));
        localStorage.setItem('neo-tasks-categories', JSON.stringify(categories));
    }

    function loadFromLocalStorage() {
        const savedCategories = localStorage.getItem('neo-tasks-categories');
        if (savedCategories) {
            try {
                categories = JSON.parse(savedCategories) || [];
            } catch (e) {
                categories = getDefaultCategories();
            }
        } else {
            categories = getDefaultCategories();
            localStorage.setItem('neo-tasks-categories', JSON.stringify(categories));
        }

        const savedTasks = localStorage.getItem('neo-tasks-list');
        if (savedTasks) {
            try {
                tasks = JSON.parse(savedTasks) || [];
            } catch (e) {
                tasks = getDefaultTasks();
            }
        } else {
            tasks = getDefaultTasks();
            localStorage.setItem('neo-tasks-list', JSON.stringify(tasks));
        }
    }

    function getDefaultCategories() {
        return [
            { id: 'inbox', name: 'Inbox', icon: '📁', color: '#ff007f', isDefault: true },
            { id: 'work', name: 'Work', icon: '💼', color: '#00f0ff', isDefault: true },
            { id: 'personal', name: 'Personal', icon: '🏠', color: '#be2edd', isDefault: true },
            { id: 'shopping', name: 'Shopping', icon: '🛒', color: '#f0932b', isDefault: true }
        ];
    }

    function getDefaultTasks() {
        return [
            {
                id: 'seed-1',
                title: 'Welcome to Neo Task! 🚀',
                description: 'Explore themes, set task priorities, and stay organized.',
                dueDate: getTodayDateString(),
                dueTime: '23:59',
                priority: 'high',
                listId: 'inbox',
                completed: false,
                starred: true,
                subtasks: [
                    { id: 'sub-seed-1', text: 'Create a custom category list', completed: false },
                    { id: 'sub-seed-2', text: 'Check off this task', completed: false }
                ],
                createdAt: new Date().toISOString()
            },
            {
                id: 'seed-2',
                title: 'Buy groceries',
                description: 'Milk, cheese, oats, and bananas.',
                dueDate: '',
                dueTime: '',
                priority: 'low',
                listId: 'shopping',
                completed: false,
                starred: false,
                subtasks: [],
                createdAt: new Date().toISOString()
            }
        ];
    }

    // --- Helper functions ---
    function getTodayDateString() {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    function isOverdue(task) {
        if (task.completed || !task.dueDate) return false;
        
        const todayStr = getTodayDateString();
        if (task.dueDate < todayStr) return true;
        
        if (task.dueDate === todayStr && task.dueTime) {
            const now = new Date();
            const nowTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            return task.dueTime < nowTimeStr;
        }
        
        return false;
    }

    // --- UI Renderers ---
    function renderSidebarCategories() {
        sidebarCategoriesList.innerHTML = '';
        
        categories.forEach(cat => {
            const count = tasks.filter(t => t.listId === cat.id && !t.completed).length;
            const isSelected = activeFilter === cat.id;

            const li = document.createElement('li');
            li.innerHTML = `
                <button class="nav-item ${isSelected ? 'active' : ''}" data-filter="${cat.id}">
                    <span class="nav-icon" style="color:${cat.color};">
                        ${cat.icon}
                    </span>
                    <span class="nav-label">${cat.name}</span>
                    <span class="nav-count">${count}</span>
                </button>
            `;

            li.querySelector('button').addEventListener('click', () => {
                selectSidebarFilter(cat.id);
            });

            sidebarCategoriesList.appendChild(li);
        });
        
        document.getElementById('count-all').innerText = tasks.filter(t => !t.completed).length;
        document.getElementById('count-starred').innerText = tasks.filter(t => t.starred && !t.completed).length;
        document.getElementById('count-today').innerText = tasks.filter(t => t.dueDate === getTodayDateString() && !t.completed).length;
        
        const overdueCount = tasks.filter(t => isOverdue(t)).length;
        const countOverdueEl = document.getElementById('count-overdue');
        countOverdueEl.innerText = overdueCount;
        if (overdueCount > 0) {
            countOverdueEl.classList.add('badge-danger');
        } else {
            countOverdueEl.classList.remove('badge-danger');
        }
    }

    function selectSidebarFilter(filterId) {
        activeFilter = filterId;
        
        const staticNavs = [viewAllBtn, viewTodayBtn, viewStarredBtn, viewOverdueBtn];
        staticNavs.forEach(btn => {
            if (btn.getAttribute('data-filter') === filterId) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        appSidebar.classList.remove('active');
        playSynthSound('click');
        
        updateWorkspaceHeaderTitle();
        renderTasks();
    }

    [viewAllBtn, viewTodayBtn, viewStarredBtn, viewOverdueBtn].forEach(btn => {
        btn.addEventListener('click', () => {
            selectSidebarFilter(btn.getAttribute('data-filter'));
        });
    });

    function updateWorkspaceHeaderTitle() {
        if (activeFilter === 'all') {
            currentListTitle.innerText = 'All Tasks';
            currentListDesc.innerText = 'A comprehensive overview of your activities.';
        } else if (activeFilter === 'today') {
            currentListTitle.innerText = 'Today\'s Focus';
            currentListDesc.innerText = 'Action items scheduled for completion today.';
        } else if (activeFilter === 'starred') {
            currentListTitle.innerText = 'Starred Core';
            currentListDesc.innerText = 'High-priority flagged indicators and tasks.';
        } else if (activeFilter === 'overdue') {
            currentListTitle.innerText = 'Overdue Alert';
            currentListDesc.innerText = 'Urgent actions that have exceeded scheduled limits.';
        } else {
            const cat = categories.find(c => c.id === activeFilter);
            if (cat) {
                currentListTitle.innerHTML = `${cat.icon} ${cat.name}`;
                currentListDesc.innerText = `Dedicated list repository for ${cat.name}.`;
            }
        }
    }

    function renderTasks() {
        taskListContainer.innerHTML = '';
        
        // FILTERING
        let filteredTasks = tasks.filter(task => {
            if (activeFilter === 'today') {
                if (task.dueDate !== getTodayDateString()) return false;
            } else if (activeFilter === 'starred') {
                if (!task.starred) return false;
            } else if (activeFilter === 'overdue') {
                if (!isOverdue(task)) return false;
            } else if (activeFilter !== 'all') {
                if (task.listId !== activeFilter) return false;
            }
            
            if (searchQuery) {
                const searchLower = searchQuery.toLowerCase();
                const titleMatch = task.title.toLowerCase().includes(searchLower);
                const descMatch = task.description.toLowerCase().includes(searchLower);
                
                const cat = categories.find(c => c.id === task.listId);
                const listMatch = cat ? cat.name.toLowerCase().includes(searchLower) : false;
                
                if (!titleMatch && !descMatch && !listMatch) return false;
            }

            if (activeStatus === 'pending') {
                return !task.completed;
            } else if (activeStatus === 'completed') {
                return task.completed;
            }

            return true;
        });

        // SORTING
        filteredTasks.sort((a, b) => {
            if (sortMode === 'date-asc' || sortMode === 'date-desc') {
                if (!a.dueDate) return sortMode === 'date-asc' ? 1 : 1;
                if (!b.dueDate) return sortMode === 'date-asc' ? -1 : -1;
                
                if (a.dueDate !== b.dueDate) {
                    return sortMode === 'date-asc' 
                        ? a.dueDate.localeCompare(b.dueDate) 
                        : b.dueDate.localeCompare(a.dueDate);
                }
                
                const timeA = a.dueTime || '23:59';
                const timeB = b.dueTime || '23:59';
                return sortMode === 'date-asc' 
                    ? timeA.localeCompare(timeB) 
                    : timeB.localeCompare(timeA);
            }
            
            if (sortMode === 'priority-desc' || sortMode === 'priority-asc') {
                const priorityWeight = { high: 3, medium: 2, low: 1 };
                const wA = priorityWeight[a.priority] || 2;
                const wB = priorityWeight[b.priority] || 2;
                return sortMode === 'priority-desc' ? wB - wA : wA - wB;
            }
            
            if (sortMode === 'alphabetical-asc' || sortMode === 'alphabetical-desc') {
                return sortMode === 'alphabetical-asc'
                    ? a.title.localeCompare(b.title)
                    : b.title.localeCompare(a.title);
            }

            return 0;
        });

        if (filteredTasks.length === 0) {
            taskListContainer.classList.add('hidden');
            emptyStateVisual.classList.remove('hidden');
        } else {
            taskListContainer.classList.remove('hidden');
            emptyStateVisual.classList.add('hidden');

            filteredTasks.forEach(task => {
                const card = createTaskCardNode(task);
                taskListContainer.appendChild(card);
            });
        }

        renderSidebarCategories();
        updateMetrics();
    }

    function createTaskCardNode(task) {
        const cat = categories.find(c => c.id === task.listId) || { name: 'Inbox', color: '#ff007f' };
        
        const card = document.createElement('div');
        card.className = `task-card ${task.completed ? 'task-completed' : ''}`;
        card.setAttribute('data-id', task.id);
        
        const totalSubs = task.subtasks ? task.subtasks.length : 0;
        const completedSubs = task.subtasks ? task.subtasks.filter(s => s.completed).length : 0;
        const subtasksProgressHtml = totalSubs > 0 
            ? `<div class="tag tag-subtasks">
                <svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M19,3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M19,5V19H5V5H19M7,7V9H17V7H7M7,11V13H17V11H7M7,15V17H14V15H7Z"/></svg>
                <span>Checklist (${completedSubs}/${totalSubs})</span>
               </div>`
            : '';
        
        const priorityLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
        const priorityHtml = `<span class="tag tag-priority priority-${task.priority}">${priorityLabel}</span>`;
        
        let dateHtml = '';
        if (task.dueDate) {
            const isOver = isOverdue(task);
            const formattedDate = formatDateUI(task.dueDate, task.dueTime);
            dateHtml = `
                <div class="tag tag-date ${isOver ? 'overdue' : ''}">
                    <svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z"/></svg>
                    <span>${formattedDate}${isOver ? ' (Overdue)' : ''}</span>
                </div>
            `;
        }

        let drawerHtml = '';
        if (totalSubs > 0) {
            drawerHtml = `<div class="subtasks-drawer">`;
            task.subtasks.forEach(sub => {
                drawerHtml += `
                    <div class="drawer-item" data-subid="${sub.id}">
                        <span class="drawer-checkbox ${sub.completed ? 'checked' : ''}" aria-label="Toggle subtask">
                            <svg viewBox="0 0 24 24" width="12" height="12"><path fill="none" stroke="currentColor" stroke-width="3" d="M20,6L9,17L4,12"/></svg>
                        </span>
                        <span class="drawer-label">${sub.text}</span>
                    </div>
                `;
            });
            drawerHtml += `</div>`;
        }

        card.innerHTML = `
            <div class="task-strip" style="background:${cat.color};"></div>
            
            <div class="task-header">
                <div class="checkbox-container ${task.completed ? 'checked' : ''}">
                    <span class="custom-checkbox">
                        <svg viewBox="0 0 24 24" width="14" height="14"><path fill="none" stroke="currentColor" stroke-width="3" d="M20,6L9,17L4,12"/></svg>
                    </span>
                </div>

                <div class="task-title-group">
                    <h3 class="task-title">${task.title}</h3>
                    ${task.description ? `<p class="task-desc">${task.description}</p>` : ''}
                </div>

                <div class="task-actions">
                    <button class="star-btn ${task.starred ? 'starred' : ''}" aria-label="Star task" title="Flag/Star task">
                        <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M12,17.27L18.18,21L16.54,13.97L22,9.24L14.81,8.62L12,2L9.19,8.62L2,9.24L7.45,13.97L5.82,21L12,17.27Z"/></svg>
                    </button>
                </div>
            </div>

            ${drawerHtml}

            <div class="task-footer">
                <div class="task-tags">
                    <span class="tag tag-list" style="color:${cat.color}; background:rgba(${hexToRgb(cat.color)}, 0.05); border-color:rgba(${hexToRgb(cat.color)}, 0.12)">
                        ${cat.icon} ${cat.name}
                    </span>
                    ${priorityHtml}
                    ${dateHtml}
                    ${subtasksProgressHtml}
                </div>

                <div class="card-operations">
                    <button class="op-btn op-edit" aria-label="Edit task">
                        <svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.07,6.19L3,17.25Z"/></svg>
                        <span>Edit</span>
                    </button>
                    <button class="op-btn op-delete" aria-label="Delete task">
                        <svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/></svg>
                        <span>Delete</span>
                    </button>
                </div>
            </div>
        `;

        card.querySelector('.checkbox-container').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleTaskCompleted(task.id);
        });

        card.querySelector('.star-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleTaskStarred(task.id);
        });

        card.querySelector('.op-edit').addEventListener('click', () => {
            showTaskModal(task.id);
        });

        card.querySelector('.op-delete').addEventListener('click', () => {
            deleteTask(task.id);
        });

        if (totalSubs > 0) {
            const drawerCheckboxNodes = card.querySelectorAll('.drawer-checkbox');
            drawerCheckboxNodes.forEach(box => {
                box.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const subId = box.closest('.drawer-item').getAttribute('data-subid');
                    toggleSubtaskCompleted(task.id, subId);
                });
            });
        }

        return card;
    }

    function hexToRgb(hex) {
        const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);

        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result 
            ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` 
            : '255, 255, 255';
    }

    function formatDateUI(dateString, timeString) {
        const today = getTodayDateString();
        
        let dateLabel = '';
        if (dateString === today) {
            dateLabel = 'Today';
        } else {
            const d = new Date(dateString);
            dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }

        if (timeString) {
            return `${dateLabel} at ${timeString}`;
        }
        return dateLabel;
    }

    function updateMetrics() {
        let filteredTotalTasks = tasks.filter(task => {
            if (activeFilter === 'today') {
                return task.dueDate === getTodayDateString();
            } else if (activeFilter === 'starred') {
                return task.starred;
            } else if (activeFilter === 'overdue') {
                return isOverdue(task);
            } else if (activeFilter !== 'all') {
                return task.listId === activeFilter;
            }
            return true;
        });

        const total = filteredTotalTasks.length;
        const completed = filteredTotalTasks.filter(t => t.completed).length;
        
        statTotal.innerText = total;
        statCompleted.innerText = completed;

        const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
        completionPercentage.innerText = `${rate}%`;

        const circumference = 2 * Math.PI * 24;
        const offset = circumference - (rate / 100) * circumference;
        completionBar.style.strokeDasharray = `${circumference} ${circumference}`;
        completionBar.style.strokeDashoffset = offset;
    }

    function toggleTaskCompleted(taskId) {
        const idx = tasks.findIndex(t => t.id === taskId);
        if (idx !== -1) {
            tasks[idx].completed = !tasks[idx].completed;
            
            if (tasks[idx].completed) {
                playSynthSound('complete');
                runConfettiTrigger();
            } else {
                playSynthSound('click');
            }
            
            saveToLocalStorage();
            renderTasks();
        }
    }

    function toggleTaskStarred(taskId) {
        const idx = tasks.findIndex(t => t.id === taskId);
        if (idx !== -1) {
            tasks[idx].starred = !tasks[idx].starred;
            playSynthSound('click');
            saveToLocalStorage();
            renderTasks();
        }
    }

    function toggleSubtaskCompleted(taskId, subId) {
        const tIdx = tasks.findIndex(t => t.id === taskId);
        if (tIdx !== -1) {
            const sIdx = tasks[tIdx].subtasks.findIndex(s => s.id === subId);
            if (sIdx !== -1) {
                const sub = tasks[tIdx].subtasks[sIdx];
                sub.completed = !sub.completed;
                playSynthSound('click');
                saveToLocalStorage();
                renderTasks();
            }
        }
    }

    function populateListDropdowns() {
        taskListSelect.innerHTML = '';
        taskPrioritySelect.value = 'medium';
        
        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat.id;
            opt.innerText = `${cat.icon} ${cat.name}`;
            taskListSelect.appendChild(opt);
        });
    }

    function showTaskModal(taskId = null) {
        initAudio();
        populateListDropdowns();
        draftSubtasks = [];
        subtaskQuickInput.value = '';
        renderDraftSubtasks();

        if (taskId) {
            const task = tasks.find(t => t.id === taskId);
            if (!task) return;

            modalTaskTitle.innerText = 'Edit Task Details';
            taskIdInput.value = task.id;
            taskTitleInput.value = task.title;
            taskDescInput.value = task.description;
            taskDateInput.value = task.dueDate;
            taskTimeInput.value = task.dueTime;
            taskPrioritySelect.value = task.priority;
            taskListSelect.value = task.listId;
            
            if (task.subtasks) {
                draftSubtasks = JSON.parse(JSON.stringify(task.subtasks));
            }
            renderDraftSubtasks();

            modalTaskDelete.classList.remove('hidden');
        } else {
            modalTaskTitle.innerText = 'Create New Task';
            taskForm.reset();
            taskIdInput.value = '';
            
            const isCategory = categories.some(c => c.id === activeFilter);
            if (isCategory) {
                taskListSelect.value = activeFilter;
            } else {
                taskListSelect.value = 'inbox';
            }

            modalTaskDelete.classList.add('hidden');
        }

        taskModal.classList.remove('hidden');
        playSynthSound('click');
    }

    function hideTaskModal() {
        taskModal.classList.add('hidden');
        taskForm.reset();
        taskIdInput.value = '';
        draftSubtasks = [];
        playSynthSound('click');
    }

    floatingAddBtn.addEventListener('click', () => {
        showTaskModal();
    });
    
    emptyAddBtn.addEventListener('click', () => {
        showTaskModal();
    });

    modalTaskClose.addEventListener('click', hideTaskModal);
    modalTaskCancel.addEventListener('click', hideTaskModal);
    
    taskModal.addEventListener('click', (e) => {
        if (e.target === taskModal) hideTaskModal();
    });

    function renderDraftSubtasks() {
        subtaskDraftList.innerHTML = '';
        
        draftSubtasks.forEach((sub, idx) => {
            const li = document.createElement('li');
            li.className = 'subtask-draft-item';
            li.innerHTML = `
                <span>${sub.text}</span>
                <button type="button" class="delete-draft-btn" aria-label="Delete subtask item" data-idx="${idx}">
                    <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"/></svg>
                </button>
            `;
            
            li.querySelector('.delete-draft-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(e.currentTarget.getAttribute('data-idx'));
                draftSubtasks.splice(index, 1);
                playSynthSound('click');
                renderDraftSubtasks();
            });

            subtaskDraftList.appendChild(li);
        });
    }

    subtaskAddBtn.addEventListener('click', () => {
        const text = subtaskQuickInput.value.trim();
        if (text) {
            draftSubtasks.push({
                id: `sub_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                text: text,
                completed: false
            });
            subtaskQuickInput.value = '';
            playSynthSound('click');
            renderDraftSubtasks();
        }
    });

    subtaskQuickInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            subtaskAddBtn.click();
        }
    });

    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const id = taskIdInput.value;
        const title = taskTitleInput.value.trim();
        const description = taskDescInput.value.trim();
        const dueDate = taskDateInput.value;
        const dueTime = taskTimeInput.value;
        const priority = taskPrioritySelect.value;
        const listId = taskListSelect.value;

        if (id) {
            const idx = tasks.findIndex(t => t.id === id);
            if (idx !== -1) {
                const oldTask = tasks[idx];
                tasks[idx] = {
                    ...oldTask,
                    title,
                    description,
                    dueDate,
                    dueTime,
                    priority,
                    listId,
                    subtasks: draftSubtasks
                };
            }
        } else {
            tasks.push({
                id: `task_${Date.now()}`,
                title,
                description,
                dueDate,
                dueTime,
                priority,
                listId,
                completed: false,
                starred: false,
                subtasks: draftSubtasks,
                createdAt: new Date().toISOString()
            });
        }

        saveToLocalStorage();
        hideTaskModal();
        renderTasks();
    });

    modalTaskDelete.addEventListener('click', () => {
        const id = taskIdInput.value;
        if (id) {
            deleteTask(id);
            hideTaskModal();
        }
    });

    function deleteTask(taskId) {
        const idx = tasks.findIndex(t => t.id === taskId);
        if (idx !== -1) {
            deletedTaskCache = tasks[idx];
            tasks.splice(idx, 1);
            saveToLocalStorage();
            renderTasks();
            
            playSynthSound('click');
            showUndoToast();
        }
    }

    function showUndoToast() {
        if (toastTimeout) clearTimeout(toastTimeout);
        toastContainer.innerHTML = '';

        const toast = document.createElement('div');
        toast.className = 'toast-message';
        toast.innerHTML = `
            <div class="toast-body">Task deleted successfully.</div>
            <button class="toast-undo-btn">Undo</button>
        `;

        toast.querySelector('.toast-undo-btn').addEventListener('click', () => {
            if (deletedTaskCache) {
                tasks.push(deletedTaskCache);
                deletedTaskCache = null;
                saveToLocalStorage();
                renderTasks();
                playSynthSound('complete');
                
                toast.classList.add('fade-out');
                setTimeout(() => toast.remove(), 300);
            }
        });

        toastContainer.appendChild(toast);

        toastTimeout = setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => {
                toast.remove();
                deletedTaskCache = null;
            }, 300);
        }, 5000);
    }

    // --- Custom Category List Creator ---
    let selectedIcon = '📁';
    let selectedColor = '#ff007f';

    addListBtn.addEventListener('click', () => {
        selectedIcon = '📁';
        selectedColor = '#ff007f';
        
        listIconPicker.querySelectorAll('.picker-icon').forEach(btn => btn.classList.remove('active'));
        listIconPicker.querySelector('.picker-icon[data-icon="📁"]').classList.add('active');
        
        listColorPicker.querySelectorAll('.picker-color').forEach(btn => btn.classList.remove('active'));
        listColorPicker.querySelector('.picker-color[data-color="#ff007f"]').classList.add('active');
        
        listNameInput.value = '';
        listModal.classList.remove('hidden');
        playSynthSound('click');
    });

    listModalClose.addEventListener('click', () => {
        listModal.classList.add('hidden');
        playSynthSound('click');
    });
    listModalCancel.addEventListener('click', () => {
        listModal.classList.add('hidden');
        playSynthSound('click');
    });
    listModal.addEventListener('click', (e) => {
        if (e.target === listModal) listModal.classList.add('hidden');
    });

    listIconPicker.querySelectorAll('.picker-icon').forEach(btn => {
        btn.addEventListener('click', () => {
            listIconPicker.querySelectorAll('.picker-icon').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedIcon = btn.getAttribute('data-icon');
            playSynthSound('click');
        });
    });

    listColorPicker.querySelectorAll('.picker-color').forEach(btn => {
        btn.addEventListener('click', () => {
            listColorPicker.querySelectorAll('.picker-color').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedColor = btn.getAttribute('data-color');
            playSynthSound('click');
        });
    });

    listForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = listNameInput.value.trim();
        if (name) {
            const listId = `list_${Date.now()}`;
            categories.push({
                id: listId,
                name: name,
                icon: selectedIcon,
                color: selectedColor,
                isDefault: false
            });
            
            saveToLocalStorage();
            listModal.classList.add('hidden');
            renderSidebarCategories();
            selectSidebarFilter(listId);
            playSynthSound('complete');
        }
    });

    // --- Search, Sort, Filter Event Listeners ---
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderTasks();
    });

    sortSelect.addEventListener('change', (e) => {
        sortMode = e.target.value;
        playSynthSound('click');
        renderTasks();
    });

    filterPillsContainer.querySelectorAll('.pill').forEach(pill => {
        pill.addEventListener('click', () => {
            filterPillsContainer.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            activeStatus = pill.getAttribute('data-status');
            playSynthSound('click');
            renderTasks();
        });
    });

    // --- Overdue Background Alert Checker ---
    let checkedOverdueTasks = {};

    function checkOverdueReminders() {
        const todayStr = getTodayDateString();
        const now = new Date();
        const nowTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        tasks.forEach(task => {
            if (!task.completed && task.dueDate && !checkedOverdueTasks[task.id]) {
                let trigger = false;
                
                if (task.dueDate < todayStr) {
                    trigger = true;
                } else if (task.dueDate === todayStr && task.dueTime) {
                    if (task.dueTime <= nowTimeStr) {
                        trigger = true;
                    }
                }

                if (trigger) {
                    checkedOverdueTasks[task.id] = true;
                    playSynthSound('alert');
                    triggerSystemNotification(
                        `Task Overdue! ⏰`,
                        `"${task.title}" was due by ${formatDateUI(task.dueDate, task.dueTime)}.`
                    );
                    renderTasks();
                }
            }
        });
    }

    setInterval(checkOverdueReminders, 30000);

    loadFromLocalStorage();
    updateWorkspaceHeaderTitle();
    renderTasks();
    setTimeout(checkOverdueReminders, 2000);
});
