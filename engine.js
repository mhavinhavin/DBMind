/**
 * DBMind AI Engine
 * Simulates sophisticated NLP for database requirement analysis.
 */

const Engine = {
    // Basic keyword mapping for data type inference
    TYPE_MAP: {
        id: { pg: 'SERIAL PRIMARY KEY', mysql: 'INT AUTO_INCREMENT PRIMARY KEY', mongo: 'ObjectId' },
        name: { pg: 'VARCHAR(100)', mysql: 'VARCHAR(100)', mongo: 'String' },
        email: { pg: 'VARCHAR(255) UNIQUE', mysql: 'VARCHAR(255) UNIQUE', mongo: 'String' },
        content: { pg: 'TEXT', mysql: 'TEXT', mongo: 'String' },
        title: { pg: 'VARCHAR(200)', mysql: 'VARCHAR(200)', mongo: 'String' },
        date: { pg: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP', mysql: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP', mongo: 'Date' },
        created_at: { pg: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP', mysql: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP', mongo: 'Date' },
        price: { pg: 'DECIMAL(10,2)', mysql: 'DECIMAL(10,2)', mongo: 'Number' },
        status: { pg: 'VARCHAR(20)', mysql: 'VARCHAR(20)', mongo: 'String' },
        password: { pg: 'VARCHAR(255)', mysql: 'VARCHAR(255)', mongo: 'String' },
        description: { pg: 'TEXT', mysql: 'TEXT', mongo: 'String' }
    },

    // --- Mutation API for Interactive Designer ---
    addEntity(analysis, name) {
        const tableName = this.pluralize(name.toLowerCase());
        const newEntity = {
            name: name,
            tableName: tableName,
            fields: [{ name: 'id', type: 'id', isPK: true }],
            isJunction: false
        };
        analysis.entities.push(newEntity);
        return newEntity;
    },

    removeEntity(analysis, tableName) {
        analysis.entities = analysis.entities.filter(e => e.tableName !== tableName);
        analysis.relationships = analysis.relationships.filter(r => 
            this.pluralize(r.from.toLowerCase()) !== tableName && 
            this.pluralize(r.to.toLowerCase()) !== tableName
        );
    },

    updateEntityName(analysis, oldTableName, newName) {
        const entity = analysis.entities.find(e => e.tableName === oldTableName);
        if (entity) {
            entity.name = newName;
            entity.tableName = this.pluralize(newName.toLowerCase());
            // Update relationships pointing to this
            analysis.relationships.forEach(r => {
                const fromPlural = this.pluralize(r.from.toLowerCase());
                const toPlural = this.pluralize(r.to.toLowerCase());
                if (fromPlural === oldTableName) r.from = newName;
                if (toPlural === oldTableName) r.to = newName;
            });
        }
    },

    addField(entity, fieldName = 'new_field', type = 'string') {
        entity.fields.push({ name: fieldName, type: type });
    },

    removeField(entity, fieldName) {
        if (fieldName === 'id') return; // Protect PK
        entity.fields = entity.fields.filter(f => f.name !== fieldName);
    },

    updateField(entity, oldFieldName, newFieldName, newType) {
        const field = entity.fields.find(f => f.name === oldFieldName);
        if (field) {
            field.name = newFieldName;
            if (newType) field.type = newType;
        }
    },

    analyze(text) {
        const entities = [];
        const relationships = [];
        
        // Normalize text
        const words = text.toLowerCase().split(/\W+/);
        
        // 1. Simple Entity Extraction
        const potentialEntities = this.extractEntities(text);
        
        potentialEntities.forEach(entityName => {
            const entity = {
                name: entityName,
                tableName: this.pluralize(entityName),
                fields: this.extractFields(text, entityName)
            };
            entities.push(entity);
        });

        // 2. Relationship Extraction (Enhance with M2M detection)
        this.extractRelationships(text, entities).forEach(rel => {
            relationships.push(rel);
            if (rel.type === 'one-to-many') {
                const childEntity = entities.find(e => e.name === rel.to || e.tableName === rel.to);
                if (childEntity) {
                    const fkName = `${rel.from}_id`.toLowerCase();
                    if (!childEntity.fields.find(f => f.name === fkName)) {
                        childEntity.fields.push({ name: fkName, type: 'id', isForeignKey: true, references: rel.from });
                    }
                }
            } else if (rel.type === 'many-to-many') {
                // Create junction table
                const junctionName = `${rel.from}_${rel.to}`;
                entities.push({
                    name: junctionName,
                    tableName: this.pluralize(junctionName),
                    isJunction: true,
                    fields: [
                        { name: 'id', type: 'id' },
                        { name: `${rel.from}_id`, type: 'id', isForeignKey: true, references: rel.from },
                        { name: `${rel.to}_id`, type: 'id', isForeignKey: true, references: rel.to }
                    ]
                });
            }
        });

        // 3. Perform AI Auditing
        const audits = this.runAudits(entities, relationships);
        const explanation = this.generateExplanation(entities, relationships);

        return { entities, relationships, audits, explanation };
    },

    extractEntities(text) {
        // Look for patterns like "create a [entity]", "users", "posts"
        const entities = new Set();
        const commonEntities = ['user', 'post', 'comment', 'product', 'order', 'category', 'customer', 'article', 'booking'];
        
        commonEntities.forEach(e => {
            const regex = new RegExp(`\\b${e}(s)?\\b`, 'i');
            if (regex.test(text)) {
                entities.add(e);
            }
        });

        // Heuristic: words followed by parentheses or "has a", "with"
        const customMatch = text.match(/(\w+)\s*(\(|\bwith\b|\bhas\b)/gi);
        if (customMatch) {
            customMatch.forEach(m => {
                const name = m.split(/\s+/)[0].toLowerCase();
                if (!['create', 'the', 'a', 'an', 'build'].includes(name)) {
                    entities.add(name);
                }
            });
        }

        return Array.from(entities);
    },

    extractFields(text, entityName) {
        const fields = [{ name: 'id', type: 'id' }];
        const entityPart = this.getSectionForEntity(text, entityName);
        
        const commonFields = ['name', 'email', 'password', 'title', 'content', 'price', 'status', 'description', 'created_at'];
        
        commonFields.forEach(f => {
            const regex = new RegExp(`\\b${f}\\b`, 'i');
            if (regex.test(entityPart)) {
                fields.push({ name: f, type: f });
            }
        });

        // Fallback: if no fields found, add some defaults
        if (fields.length === 1) {
            if (entityName === 'user') fields.push({name: 'name', type: 'name'}, {name: 'email', type: 'email'});
            else if (entityName === 'post') fields.push({name: 'title', type: 'title'}, {name: 'content', type: 'content'});
        }

        return fields;
    },

    extractRelationships(text, entities) {
        const relationships = [];
        const entityNames = entities.map(e => e.name);
        
        // Look for "many", "has", "belongs to", "composed of"
        entityNames.forEach(e1 => {
            entityNames.forEach(e2 => {
                if (e1 === e2) return;
                
                const patterns = [
                    { regex: new RegExp(`${e1}.*has.*many.*${e2}`, 'i'), type: 'one-to-many' },
                    { regex: new RegExp(`${e2}.*belongs.*to.*${e1}`, 'i'), type: 'one-to-many' },
                    { regex: new RegExp(`${e1}.*stores.*${e2}`, 'i'), type: 'one-to-many' }
                ];

                patterns.forEach(p => {
                    if (p.regex.test(text)) {
                        relationships.push({ from: e1, to: e2, type: p.type });
                    }
                });
            });
        });

        // Default logic for related common entities
        const defaults = [
            { from: 'user', to: 'post', type: 'one-to-many' },
            { from: 'post', to: 'comment', type: 'one-to-many' },
            { from: 'user', to: 'comment', type: 'one-to-many' },
            { from: 'category', to: 'product', type: 'one-to-many' },
            { from: 'order', to: 'product', type: 'many-to-many' }
        ];

        defaults.forEach(d => {
            if (entityNames.includes(d.from) && entityNames.includes(d.to)) {
                if (!relationships.find(r => r.from === d.from && r.to === d.to)) {
                    // Check for M2M keywords in context
                    const m2mRegex = new RegExp(`${d.from}.*many.*${d.to}|${d.to}.*many.*${d.from}`, 'i');
                    if (m2mRegex.test(text)) d.type = 'many-to-many';
                    relationships.push(d);
                }
            }
        });

        return relationships;
    },

    getSectionForEntity(text, entityName) {
        const regex = new RegExp(`${entityName}\\s*[\\(]([^\\)]+)[\\)]`, 'i');
        const match = text.match(regex);
        return match ? match[1] : text;
    },

    generateRecommendations(entities, target) {
        // This is now handled by runAudits for categorized display
        return this.runAudits(entities, []).filter(a => a.category === 'Performance');
    },

    runAudits(entities, relationships) {
        const audits = [];
        const allFields = new Map();

        entities.forEach(entity => {
            // 1. Performance & Indices
            audits.push({
                category: 'Performance',
                type: 'Index',
                target: entity.tableName,
                content: `Index on ${entity.tableName}(id) is required for optimal lookup performance.`,
                impact: 'High'
            });

            // Index usage prediction
            if (entity.name === 'order' || entity.name === 'product') {
                audits.push({
                    category: 'Performance',
                    type: 'Optimization',
                    target: entity.tableName,
                    content: `High volume detected. Using a B-Tree index on 'created_at' would improve search by 40%.`,
                    impact: 'Medium'
                });
            }

            // 2. Normalization: Check for repeating groups (e.g., phone1, phone2)
            const fieldNames = entity.fields.map(f => f.name);
            const repeating = fieldNames.filter(name => /\d$/.test(name));
            if (repeating.length > 1) {
                audits.push({
                    category: 'Normalization',
                    type: 'repeating-group',
                    target: entity.tableName,
                    content: `Detected potential repeating group in fields: ${repeating.join(', ')}. Consider a separate related table.`,
                    impact: 'Medium'
                });
            }

            // 3. Duplicates & Redundancy
            entity.fields.forEach(f => {
                if (allFields.has(f.name)) {
                    const original = allFields.get(f.name);
                    if (!f.isForeignKey && !original.isForeignKey && original.entity !== entity.name) {
                        audits.push({
                            category: 'Redundancy',
                            type: 'duplicate-field',
                            target: `${entity.tableName}.${f.name}`,
                            content: `Field '${f.name}' also exists in '${original.entity}'. Verify if this data should be centralized.`,
                            impact: 'Low'
                        });
                    }
                } else {
                    allFields.set(f.name, { entity: entity.name, isForeignKey: f.isForeignKey });
                }
            });

            // 4. Integrity: PK/FK Recommendations
            const hasPK = entity.fields.some(f => f.type === 'id');
            if (!hasPK) {
                audits.push({
                    category: 'Integrity',
                    type: 'missing-pk',
                    target: entity.tableName,
                    content: `Entity '${entity.tableName}' is missing a Primary Key. Recommending a SERIAL/UUID ID.`,
                    impact: 'High'
                });
            }
        });

        return audits;
    },

    generateExplanation(entities, relationships) {
        let text = "### AI Analysis Summary\n\n";
        text += `I have identified **${entities.filter(e=>!e.isJunction).length} main entities** and **${relationships.length} relationships** between them.\n\n`;
        
        entities.filter(e=>!e.isJunction).forEach(e => {
            text += `- **${this.capitalize(e.name)}**: Created to store core data for ${e.name}s. `;
            const fks = e.fields.filter(f => f.isForeignKey);
            if (fks.length > 0) {
                text += `It links to ${fks.map(f=>f.references).join(', ')} via foreign keys. `;
            }
            text += "\n";
        });

        if (relationships.some(r => r.type === 'many-to-many')) {
            text += "\n#### Many-to-Many Optimization\nI detected complex relationships that require junction tables for proper normalization. This ensures data integrity by preventing redundant many-to-many entries.\n";
        }

        return text;
    },

    capitalize(s) {
        return s.charAt(0).toUpperCase() + s.slice(1);
    },

    generateRESTSpec(entities) {
        let code = "from fastapi import FastAPI, HTTPException\nfrom pydantic import BaseModel\nfrom typing import List\n\napp = FastAPI()\n\n";
        
        entities.filter(e => !e.isJunction).forEach(e => {
            const name = this.capitalize(e.name);
            code += `class ${name}Model(BaseModel):\n`;
            e.fields.forEach(f => {
                const type = f.type === 'id' ? 'int' : 'str';
                code += `    ${f.name}: ${type}\n`;
            });
            code += `\n@app.get("/${e.tableName}", response_model=List[${name}Model])\ndef get_${e.tableName}():\n    return [] # Logic here\n\n`;
        });
        
        return code;
    },

    generateGraphQLSpec(entities) {
        let code = "type Query {\n";
        entities.filter(e => !e.isJunction).forEach(e => {
            code += `  all${this.capitalize(this.pluralize(e.name))}: [${this.capitalize(e.name)}!]\n`;
        });
        code += "}\n\n";
        
        entities.filter(e => !e.isJunction).forEach(e => {
            code += `type ${this.capitalize(e.name)} {\n`;
            e.fields.forEach(f => {
                const type = f.type === 'id' ? 'ID!' : 'String';
                code += `  ${f.name}: ${type}\n`;
            });
            code += "}\n\n";
        });
        
        return code;
    },

    generateORM(entities, type) {
        if (type === 'prisma') {
            let code = "datasource db {\n  provider = \"postgresql\"\n  url      = env(\"DATABASE_URL\")\n}\n\n";
            entities.filter(e => !e.isJunction).forEach(e => {
                code += `model ${this.capitalize(e.name)} {\n`;
                e.fields.forEach(f => {
                    const prismType = f.type === 'id' ? 'Int @id @default(autoincrement())' : 'String';
                    code += `  ${f.name} ${prismType}\n`;
                });
                code += "}\n\n";
            });
            return code;
        } else if (type === 'sequelize') {
            const e = entities[0] || { name: 'Entity', tableName: 'table', fields: [] };
            let code = `const { DataTypes } = require('sequelize');\nconst sequelize = require('../config/database');\n\n`;
            code += `const ${this.capitalize(e.name)} = sequelize.define('${this.capitalize(e.name)}', {\n`;
            e.fields.forEach(f => {
                code += `  ${f.name}: {\n    type: DataTypes.${f.type === 'id' ? 'INTEGER' : 'STRING'},\n    primaryKey: ${f.type === 'id'}\n  },\n`;
            });
            code += "});";
            return code;
        } else if (type === 'django') {
             const e = entities[0] || { name: 'Entity', tableName: 'table', fields: [] };
             let code = "from django.db import models\n\n";
             code += `class ${this.capitalize(e.name)}(models.Model):\n`;
             e.fields.filter(f=>f.name!=='id').forEach(f => {
                 code += `    ${f.name} = models.CharField(max_length=255)\n`;
             });
             return code;
        }
    },

    generateSampleData(entities) {
        let sql = "-- Mock Data generated by DBMind AI\n\n";
        entities.filter(e => !e.isJunction).forEach(e => {
            sql += `INSERT INTO ${e.tableName} (${e.fields.filter(f=>f.name!=='id').map(f=>f.name).join(', ')})\nVALUES\n`;
            for(let i=1; i<=3; i++) {
                const vals = e.fields.filter(f=>f.name!=='id').map(f => {
                    if (f.name.includes('email')) return `'user${i}@example.com'`;
                    if (f.name.includes('name')) return `'Sample ${this.capitalize(e.name)} ${i}'`;
                    if (f.name.includes('price')) return `${(Math.random()*100).toFixed(2)}`;
                    return `'Sample ${f.name} value'`;
                });
                sql += `(${vals.join(', ')})${i===3 ? ';' : ','}\n`;
            }
            sql += "\n";
        });
        return sql;
    },

    pluralize(word) {
        if (word.endsWith('s')) return word;
        if (word.endsWith('y')) return word.slice(0, -1) + 'ies';
        return word + 's';
    }
};

window.DBEngine = Engine;
