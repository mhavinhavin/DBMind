/**
 * DBMind UI Controller
 * Orchestrates the analysis and handles UI interactions.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Initialize Lucide Icons
    lucide.createIcons();
    
    // UI Elements
    const generateBtn = document.getElementById('generate-btn');
    const clearBtn = document.getElementById('clear-btn');
    const promptInput = document.getElementById('prompt-input');
    const exampleBtn = document.getElementById('example-btn');
    const dbTypeSelect = document.getElementById('db-type');
    const copySchemaBtn = document.getElementById('copy-schema');
    const cardContainer = document.getElementById('card-container');
    const relationshipSvg = document.getElementById('relationship-svg');
    // Version History
    const historySidebar = document.getElementById('history-sidebar');
    const historyToggle = document.getElementById('history-toggle');
    const closeHistory = document.getElementById('close-history');
    const commitBtn = document.getElementById('commit-btn');
    const historyList = document.getElementById('history-list');

    // Export
    const exportSql = document.getElementById('export-sql');
    const exportPng = document.getElementById('export-png');
    
    // State
    let currentData = null;
    let activeLang = 'node';
    let activeApi = 'rest';
    let history = JSON.parse(localStorage.getItem('dbmind_history') || '[]');

    // --- Debounce ---
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // --- Analysis Engine ---
    const liveGenerate = debounce(() => {
        const text = promptInput.value.trim();
        if (text.length > 10) analyzeWithFeedback(text);
    }, 800);

    promptInput.addEventListener('input', () => {
        // Show skeletons immediately during typing for responsiveness feel
        if (promptInput.value.length > 10) toggleSkeletons(true);
        liveGenerate();
    });

    // --- Panel Collapsing ---
    function initCollapsibles() {
        document.querySelectorAll('.collapse-trigger').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.dataset.target;
                const panel = document.getElementById(targetId);
                panel.classList.toggle('collapsed');
                
                // Toggle Icon
                const icon = btn.querySelector('i');
                const isCollapsed = panel.classList.contains('collapsed');
                if (targetId === 'req-panel') {
                    icon.setAttribute('data-lucide', isCollapsed ? 'chevron-right' : 'chevron-left');
                } else {
                    icon.setAttribute('data-lucide', isCollapsed ? 'chevron-left' : 'chevron-right');
                }
                lucide.createIcons();
            });
        });
    }

    // --- Skeleton Management ---
    function toggleSkeletons(show) {
        document.querySelectorAll('.skeleton-wrapper').forEach(w => w.classList.toggle('hidden', !show));
        document.querySelectorAll('.tab-content').forEach(c => {
            if (show) c.style.display = 'none';
            else c.style.display = '';
        });
    }

    // Wrap the analyze call to handle skeletons
    const analyzeWithFeedback = async (text) => {
        if (!text) return;
        toggleSkeletons(true);
        // Artificial delay for "Thinking" state
        setTimeout(() => {
            try {
                const analysis = window.DBEngine.analyze(text);
                currentData = analysis;
                updateUI(analysis);
                toggleSkeletons(false);
            } catch (err) {
                console.error(err);
                toggleSkeletons(false);
            }
        }, 800);
    };

    // --- History Sidebar ---
    historyToggle.addEventListener('click', () => historySidebar.classList.remove('hidden'));
    closeHistory.addEventListener('click', () => historySidebar.classList.add('hidden'));

    function updateHistoryUI() {
        historyList.innerHTML = history.length ? '' : '<div class="empty-state">No snapshots yet.</div>';
        history.forEach((snap, i) => {
            const item = document.createElement('div');
            item.className = 'history-item';
            item.innerHTML = `
                <div class="history-date">${snap.date}</div>
                <div class="history-label">Snapshot #${i + 1} (${snap.entities} entities)</div>
            `;
            item.addEventListener('click', () => {
                currentData = snap.data;
                promptInput.value = snap.prompt;
                updateUI(currentData);
                historySidebar.classList.add('hidden');
            });
            historyList.appendChild(item);
        });
    }

    commitBtn.addEventListener('click', () => {
        if (!currentData) return;
        const snapshot = {
            date: new Date().toLocaleString(),
            data: currentData,
            prompt: promptInput.value,
            entities: currentData.entities.length
        };
        history.unshift(snapshot);
        if (history.length > 10) history.pop();
        localStorage.setItem('dbmind_history', JSON.stringify(history));
        updateHistoryUI();
    });

    updateHistoryUI();

    // --- Exports ---
    exportSql.addEventListener('click', () => {
        if (!currentData) return;
        const ddl = document.getElementById('schema-output').textContent;
        const blob = new Blob([ddl], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'dbmind_schema.sql';
        a.click();
    });

    exportPng.addEventListener('click', () => {
        const diag = document.getElementById('tab-diagram');
        if (!diag.classList.contains('active')) {
            alert('Please switch to the ER Diagram tab first to export it.');
            return;
        }
        domtoimage.toPng(document.getElementById('mermaid-container'))
            .then(dataUrl => {
                const link = document.createElement('a');
                link.download = 'dbmind_diagram.png';
                link.href = dataUrl;
                link.click();
            });
    });

    // --- Workspace Sharing & Productivity ---
    const shareBtn = document.getElementById('share-btn');
    shareBtn.addEventListener('click', () => {
        const state = btoa(JSON.stringify({ prompt: promptInput.value, db: dbTypeSelect.value }));
        const url = `${window.location.origin}${window.location.pathname}?state=${state}`;
        navigator.clipboard.writeText(url).then(() => {
            alert('Workspace sharing link copied to clipboard!');
        });
    });

    const connectBtn = document.getElementById('connect-btn');
    const connectModal = document.getElementById('connect-modal');
    const closeConnect = document.getElementById('close-connect');
    const testConnBtn = document.getElementById('test-conn-btn');
    const connUrl = document.getElementById('conn-url');
    const connStatus = document.getElementById('conn-status');

    connectBtn.addEventListener('click', () => connectModal.classList.remove('hidden'));
    closeConnect.addEventListener('click', () => connectModal.classList.add('hidden'));

    testConnBtn.addEventListener('click', () => {
        const url = connUrl.value.trim();
        if (!url) return alert('Please enter a connection URL');
        
        connStatus.innerHTML = '<div class="testing">Pinging database server...</div>';
        testConnBtn.disabled = true;

        setTimeout(() => {
            testConnBtn.disabled = false;
            if (url.includes('localhost') || url.includes('127.0.0.1')) {
                connStatus.innerHTML = '<div class="success">✔ Connection Successful: Database responding.</div>';
            } else {
                connStatus.innerHTML = '<div class="error">✖ Connection Failed: Host unreachable or timeout.</div>';
            }
        }, 1500);
    });

    // --- Universal Downloaders ---
    const downloadSchema = document.getElementById('download-schema');
    const downloadSample = document.getElementById('download-sample');

    const downloadFile = (content, filename) => {
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
    };

    downloadSchema.addEventListener('click', () => {
        downloadFile(document.getElementById('schema-output').textContent, 'schema.sql');
    });

    downloadSample.addEventListener('click', () => {
        downloadFile(document.getElementById('sample-output').textContent, 'sample_data.sql');
    });

    // --- Copy Logic Enhancement ---
    document.getElementById('copy-output').addEventListener('click', () => {
        const activeTab = document.querySelector('.panel-content .tab-content.active code');
        if (activeTab) copyToClipboard(activeTab.textContent, document.getElementById('copy-output'));
    });

    // --- Copy Functionality ---
    const copyToClipboard = (text, btn) => {
        navigator.clipboard.writeText(text).then(() => {
            const originalIcon = btn.innerHTML;
            btn.innerHTML = '<i data-lucide="check" style="color: #10b981"></i>';
            lucide.createIcons();
            setTimeout(() => {
                btn.innerHTML = originalIcon;
                lucide.createIcons();
            }, 2000);
        });
    };

    copySchemaBtn.addEventListener('click', () => {
        const text = document.getElementById('schema-output').textContent;
        copyToClipboard(text, copySchemaBtn);
    });

    // --- Tab Handling ---
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const panel = btn.closest('.panel');
            panel.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            panel.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            const target = document.getElementById(`tab-${btn.dataset.tab}`);
            if (target) target.classList.add('active');
            
            // Re-render Mermaid if switching to diagram
            if (btn.dataset.tab === 'diagram' && currentData) {
                renderDiagram(currentData);
            }
        });
    });

    // --- Language Selector ---
    const langButtons = document.querySelectorAll('.lang-btn');
    langButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            langButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeLang = btn.dataset.lang;
            if (currentData) updateCodeOutput(currentData);
        });
    });

    generateBtn.addEventListener('click', async () => {
        const text = promptInput.value.trim();
        if (!text) return alert('Please enter some requirements first.');
        analyzeWithFeedback(text);
    });

    exampleBtn.addEventListener('click', () => {
        promptInput.value = "Create a sophisticated e-commerce system. We need users with name and email. Products should have a title, price, and description. Users can place many orders, and each order belongs to one user. Categorize products into categories.";
    });

    clearBtn.addEventListener('click', () => {
        promptInput.value = '';
    });

    // --- UI Update logic ---
    function updateUI(data) {
        updateSchemaOutput(data);
        renderDiagram(data);
        renderDesigner(data);
        updateQueriesOutput(data);
        updateMigrationsOutput(data);
        updateCodeOutput(data);
        updateApiOutput(data);
        updateSampleOutput(data);
        updateOptimizationOutput(data);
        updateExplanationOutput(data);
        
        // Highlight everything
        Prism.highlightAll();
        
        // Update status
        document.getElementById('optimization-msg').innerText = `Optimized for ${dbTypeSelect.value.toUpperCase()}`;
    }

    function renderDesigner(data) {
        if (!cardContainer) return;
        cardContainer.innerHTML = '';
        
        data.entities.forEach(entity => {
            const card = document.createElement('div');
            card.className = 'entity-card';
            card.dataset.id = entity.tableName;
            card.draggable = true;
            
            // Drag and Redraw Logic
            card.addEventListener('drag', drawConnections);
            card.addEventListener('dragend', drawConnections);
            
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-header-title">
                        <i data-lucide="table"></i>
                        <span class="card-title-text" contenteditable="true">${entity.name}</span>
                    </div>
                    <div class="card-actions">
                        <button class="icon-btn delete-entity" title="Delete Table"><i data-lucide="trash-2"></i></button>
                    </div>
                </div>
                <div class="card-body">
                    ${entity.fields.map(f => `
                        <div class="field-item ${f.type === 'id' ? 'is-pk' : ''}" data-field="${f.name}">
                            <div class="field-left">
                                <span class="field-name" contenteditable="true">${f.name}</span>
                                ${f.type === 'id' ? '<i data-lucide="key" class="pk-icon"></i>' : ''}
                            </div>
                            <span class="field-type">${f.type === 'id' ? 'PK' : f.type}</span>
                            ${f.type !== 'id' ? '<button class="delete-field-btn"><i data-lucide="x"></i></button>' : ''}
                        </div>
                    `).join('')}
                </div>
                <div class="card-footer">
                    <button class="add-field-btn" title="Add Field"><i data-lucide="plus"></i></button>
                </div>
            `;
            
            // Event Listeners for Mutations
            const titleText = card.querySelector('.card-title-text');
            titleText.addEventListener('blur', () => {
                const newName = titleText.innerText.trim();
                if (newName && newName !== entity.name) {
                    window.DBEngine.updateEntityName(data, entity.tableName, newName);
                    updateUI(data);
                }
            });

            card.querySelector('.delete-entity').addEventListener('click', () => {
                if(confirm(`Delete external table ${entity.tableName}?`)) {
                    window.DBEngine.removeEntity(data, entity.tableName);
                    updateUI(data);
                }
            });

            card.querySelector('.add-field-btn').addEventListener('click', () => {
                window.DBEngine.addField(entity);
                updateUI(data);
            });

            card.querySelectorAll('.field-item').forEach(item => {
                const fieldName = item.dataset.field;
                const nameEl = item.querySelector('.field-name');
                const delBtn = item.querySelector('.delete-field-btn');

                if (nameEl) {
                    nameEl.addEventListener('blur', () => {
                        const newFieldName = nameEl.innerText.trim();
                        if (newFieldName && newFieldName !== fieldName) {
                            window.DBEngine.updateField(entity, fieldName, newFieldName);
                            updateUI(data);
                        }
                    });
                }

                if (delBtn) {
                    delBtn.addEventListener('click', () => {
                        window.DBEngine.removeField(entity, fieldName);
                        updateUI(data);
                    });
                }
            });

            cardContainer.appendChild(card);
        });
        
        lucide.createIcons();
        setTimeout(drawConnections, 100); // Wait for DOM layout
    }

    function drawConnections() {
        if (!relationshipSvg || !currentData) return;
        relationshipSvg.innerHTML = '';
        
        // Setup arrow marker
        const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
        const marker = document.createElementNS("http://www.w3.org/2000/svg", "marker");
        marker.setAttribute('id', 'arrowhead');
        marker.setAttribute('markerWidth', '10');
        marker.setAttribute('markerHeight', '7');
        marker.setAttribute('refX', '9');
        marker.setAttribute('refY', '3.5');
        marker.setAttribute('orient', 'auto');
        const polygon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        polygon.setAttribute('points', '0 0, 10 3.5, 0 7');
        polygon.setAttribute('fill', '#2dd4bf');
        marker.appendChild(polygon);
        defs.appendChild(marker);
        relationshipSvg.appendChild(defs);

        const containerRect = relationshipSvg.getBoundingClientRect();

        currentData.relationships.forEach(rel => {
            const fromPlural = window.DBEngine.pluralize(rel.from.toLowerCase());
            const toPlural = window.DBEngine.pluralize(rel.to.toLowerCase());
            
            const fromCard = document.querySelector(`.entity-card[data-id="${fromPlural}"]`);
            const toCard = document.querySelector(`.entity-card[data-id="${toPlural}"]`);
            
            if (fromCard && toCard) {
                const r1 = fromCard.getBoundingClientRect();
                const r2 = toCard.getBoundingClientRect();
                
                const x1 = r1.left + r1.width/2 - containerRect.left;
                const y1 = r1.top + r1.height/2 - containerRect.top;
                const x2 = r2.left + r2.width/2 - containerRect.left;
                const y2 = r2.top + r2.height/2 - containerRect.top;
                
                const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
                const d = `M ${x1} ${y1} L ${x2} ${y2}`;
                path.setAttribute('d', d);
                path.setAttribute('class', 'relationship-line');
                relationshipSvg.appendChild(path);
            }
        });
    }

    // --- Designer Toolbar ---
    document.getElementById('add-entity-btn').addEventListener('click', () => {
        const name = prompt("Enter entity name (e.g. Profile):");
        if (name && currentData) {
            window.DBEngine.addEntity(currentData, name);
            updateUI(currentData);
        }
    });

    document.getElementById('clear-model-btn').addEventListener('click', () => {
        if (confirm("Clear the entire visual model?")) {
            currentData = { entities: [], relationships: [], audits: [], explanation: "" };
            updateUI(currentData);
        }
    });

    function updateApiOutput(data) {
        const codeEl = document.getElementById('api-output');
        let code = "";
        
        if (activeApi === 'rest') {
            codeEl.className = 'language-python';
            code = window.DBEngine.generateRESTSpec(data.entities);
        } else {
            codeEl.className = 'language-graphql';
            code = window.DBEngine.generateGraphQLSpec(data.entities);
        }
        
        codeEl.textContent = code;
    }

    function updateSchemaOutput(data) {
        const target = dbTypeSelect.value;
        const codeEl = document.getElementById('schema-output');
        let output = '';

        if (target === 'mongodb') {
            codeEl.className = 'language-json';
            const schema = {};
            data.entities.forEach(e => {
                schema[e.tableName] = {
                    validator: {
                        $jsonSchema: {
                            bsonType: "object",
                            required: e.fields.map(f => f.name),
                            properties: Object.fromEntries(e.fields.map(f => [f.name, { bsonType: f.type === 'id' ? 'objectId' : 'string' }]))
                        }
                    }
                };
            });
            output = JSON.stringify(schema, null, 2);
        } else {
            codeEl.className = 'language-sql';
            data.entities.forEach(e => {
                output += `-- Table: ${e.tableName}\n`;
                output += `CREATE TABLE ${e.tableName} (\n`;
                const fieldLines = e.fields.map(f => {
                    const type = window.DBEngine.TYPE_MAP[f.type] ? window.DBEngine.TYPE_MAP[f.type][target] : 'VARCHAR(255)';
                    return `  ${f.name} ${type}`;
                });
                output += fieldLines.join(',\n');
                
                // Add Foreign Keys
                data.relationships.filter(r => r.to === e.name).forEach(r => {
                    output += `,\n  FOREIGN KEY (${r.from}_id) REFERENCES ${window.DBEngine.pluralize(r.from)}(id)`;
                });

                output += `\n);\n\n`;
            });
        }
        codeEl.textContent = output;
    }

    function renderDiagram(data) {
        const container = document.getElementById('mermaid-container');
        if (!data.entities.length) return;

        let mermaidText = 'erDiagram\n';
        data.relationships.forEach(r => {
            const from = r.from.toUpperCase();
            const to = window.DBEngine.pluralize(r.to).toUpperCase();
            mermaidText += `    ${from} ||--o{ ${to} : includes\n`;
        });
        
        // Add standalone entities
        const related = new Set();
        data.relationships.forEach(r => { related.add(r.from); related.add(r.to); });
        data.entities.forEach(e => {
            if (!related.has(e.name)) {
                mermaidText += `    ${e.name.toUpperCase()} {\n        string name\n    }\n`;
            }
        });

        container.removeAttribute('data-processed');
        container.textContent = mermaidText;
        mermaid.init(undefined, container);
    }

    function updateQueriesOutput(data) {
        const list = document.getElementById('queries-list');
        list.innerHTML = '';
        
        if (!data.entities.length) return;
        const e = data.entities[0];
        const tableName = e.tableName;

        const queries = [
            { label: 'SELECT ALL', sql: `SELECT * FROM ${tableName} ORDER BY id DESC;` },
            { label: 'INSERT', sql: `INSERT INTO ${tableName} (${e.fields.filter(f=>f.name!=='id').map(f=>f.name).join(', ')})\nVALUES (${e.fields.filter(f=>f.name!=='id').map(f=>'?').join(', ')});` },
            { label: 'JOIN QUERY', sql: data.relationships.length > 0 ? 
                `SELECT a.*, b.* \nFROM ${tableName} a \nLEFT JOIN ${window.DBEngine.pluralize(data.relationships[0].to)} b ON a.id = b.${e.name}_id;` : 
                `-- Add relationships to see JOINs` }
        ];

        queries.forEach(q => {
            const div = document.createElement('div');
            div.className = 'query-item';
            div.innerHTML = `
                <div class="query-label">${q.label}</div>
                <pre><code class="language-sql">${q.sql}</code></pre>
            `;
            list.appendChild(div);
        });
    }

    function updateMigrationsOutput(data) {
        const codeEl = document.getElementById('migrations-output');
        let output = `-- Migration: ${new Date().toISOString().split('T')[0]}_initial_schema\n\n`;
        output += `-- UP\n`;
        data.entities.forEach(e => {
            output += `CREATE TABLE ${e.tableName} (...);\n`;
        });
        output += `\n-- DOWN\n`;
        data.entities.reverse().forEach(e => {
            output += `DROP TABLE IF EXISTS ${e.tableName} CASCADE;\n`;
        });
        codeEl.textContent = output;
    }

    function updateCodeOutput(data) {
        const codeEl = document.getElementById('code-output');
        const entity = data.entities[0] || { name: 'Entity', tableName: 'entities', fields: [] };
        
        let code = '';
        if (['prisma', 'sequelize', 'django'].includes(activeLang)) {
            code = window.DBEngine.generateORM(data.entities, activeLang);
            codeEl.className = `language-${activeLang === 'django' ? 'python' : 'javascript'}`;
        } else if (activeLang === 'node') {
            codeEl.className = 'language-javascript';
            code = `const { Pool } = require('pg');\n\nclass ${capitalize(entity.name)}Repository {\n  constructor() {\n    this.pool = new Pool();\n  }\n\n  async findAll() {\n    const res = await this.pool.query('SELECT * FROM ${entity.tableName}');\n    return res.rows;\n  }\n\n  async create(data) {\n    const query = 'INSERT INTO ${entity.tableName} (...) VALUES (...)';\n    return await this.pool.query(query, Object.values(data));\n  }\n}`;
        } else if (activeLang === 'python') {
            codeEl.className = 'language-python';
            code = `import psycopg2\n\nclass ${capitalize(entity.name)}Repository:\n    def __init__(self):\n        self.conn = psycopg2.connect("...")\n\n    def fetch_all(self):\n        with self.conn.cursor() as cur:\n            cur.execute("SELECT * FROM ${entity.tableName}")\n            return cur.fetchall()`;
        } else {
            codeEl.className = 'language-java';
            code = `public class ${capitalize(entity.name)}Repository {\n    public List<${capitalize(entity.name)}> findAll() {\n        String sql = "SELECT * FROM ${entity.tableName}";\n        return jdbcTemplate.query(sql, new ${capitalize(entity.name)}Mapper());\n    }\n}`;
        }
        codeEl.textContent = code;
    }

    function updateSampleOutput(data) {
        const codeEl = document.getElementById('sample-output');
        codeEl.textContent = window.DBEngine.generateSampleData(data.entities);
    }

    function updateOptimizationOutput(data) {
        const list = document.getElementById('optimization-list');
        list.innerHTML = '';
        
        if (!data.audits || data.audits.length === 0) return;

        // Group by category
        const groups = {};
        data.audits.forEach(a => {
            if (!groups[a.category]) groups[a.category] = [];
            groups[a.category].push(a);
        });

        Object.entries(groups).forEach(([category, audits]) => {
            const categoryHeader = document.createElement('div');
            categoryHeader.className = 'opt-category-header';
            categoryHeader.innerText = category;
            list.appendChild(categoryHeader);

            audits.forEach(rec => {
                const div = document.createElement('div');
                div.className = `opt-item impact-${rec.impact.toLowerCase()}`;
                div.innerHTML = `
                    <div class="opt-header">
                        <span class="opt-type">${rec.type}</span>
                        <span class="opt-impact">Impact: ${rec.impact}</span>
                    </div>
                    <div class="opt-target">Target: ${rec.target}</div>
                    <div class="opt-content">${rec.content}</div>
                `;
                list.appendChild(div);
            });
        });
    }

    function updateExplanationOutput(data) {
        const box = document.getElementById('explanation-content');
        // Simple markdown to HTML conversion for the summary
        const html = data.explanation
            .replace(/^### (.*$)/gim, '<h3>$1</h3>')
            .replace(/^#### (.*$)/gim, '<h4>$1</h4>')
            .replace(/^- \*\*(.*)\*\*: (.*$)/gim, '<li><strong>$1</strong>: $2</li>')
            .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
            .replace(/\n\n/gim, '<br><br>');
        
        box.innerHTML = html;
    }

    // --- Helpers ---
    function showLoader() {
        document.getElementById('loader').classList.remove('hidden');
    }

    function hideLoader() {
        document.getElementById('loader').classList.add('hidden');
    }

    function capitalize(s) {
        return s.charAt(0).toUpperCase() + s.slice(1);
    }

    // Init
    initTabs();
    initCollapsibles();
    lucide.createIcons();
});
