const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

const MATERIAL_TYPES = [
  'note', 'pdf', 'video', 'link', 'document', 'other'
];

// GET materials for a topic
router.get('/topic/:topicId', async (req, res) => {
  try {
    const [topics] = await pool.execute(
      'SELECT id FROM topics WHERE id = ? AND user_id = ?',
      [req.params.topicId, req.user.id]
    );

    if (topics.length === 0) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    const [materials] = await pool.execute(
      `SELECT id, topic_id, title, material_type, content,
              resource_url, is_completed, created_at, updated_at
       FROM learning_materials
       WHERE topic_id = ? AND user_id = ?
       ORDER BY created_at DESC`,
      [req.params.topicId, req.user.id]
    );

    res.json({ data: { materials } });
  } catch (error) {
    console.error('List materials error:', error.message);
    res.status(500).json({ message: 'Unable to load materials.' });
  }
});

// CREATE material
router.post('/topic/:topicId', async (req, res) => {
  try {
    const {
      title,
      material_type = 'note',
      content = null,
      resource_url = null
    } = req.body;

    if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) {
      return res.status(400).json({ message: 'A valid title is required.' });
    }

    if (!MATERIAL_TYPES.includes(material_type)) {
      return res.status(400).json({ message: 'Invalid material type.' });
    }

    if (resource_url !== null &&
        (typeof resource_url !== 'string' || resource_url.length > 2048)) {
      return res.status(400).json({ message: 'Invalid resource URL.' });
    }

    const [topics] = await pool.execute(
      'SELECT id FROM topics WHERE id = ? AND user_id = ?',
      [req.params.topicId, req.user.id]
    );

    if (topics.length === 0) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    const [result] = await pool.execute(
      `INSERT INTO learning_materials
       (user_id, topic_id, title, material_type, content, resource_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        req.params.topicId,
        title.trim(),
        material_type,
        content,
        resource_url
      ]
    );

    res.status(201).json({
      data: {
        material: {
          id: result.insertId,
          topic_id: Number(req.params.topicId),
          title: title.trim(),
          material_type,
          content,
          resource_url,
          is_completed: false
        }
      }
    });
  } catch (error) {
    console.error('Create material error:', error.message);
    res.status(500).json({ message: 'Unable to create material.' });
  }
});

// UPDATE material
router.patch('/:id', async (req, res) => {
  try {
    const { title, material_type, content, resource_url, is_completed } = req.body;

    const updates = [];
    const values = [];

    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) {
        return res.status(400).json({ message: 'Invalid title.' });
      }
      updates.push('title = ?');
      values.push(title.trim());
    }

    if (material_type !== undefined) {
      if (!MATERIAL_TYPES.includes(material_type)) {
        return res.status(400).json({ message: 'Invalid material type.' });
      }
      updates.push('material_type = ?');
      values.push(material_type);
    }

    if (content !== undefined) {
      updates.push('content = ?');
      values.push(content);
    }

    if (resource_url !== undefined) {
      if (resource_url !== null &&
          (typeof resource_url !== 'string' || resource_url.length > 2048)) {
        return res.status(400).json({ message: 'Invalid resource URL.' });
      }
      updates.push('resource_url = ?');
      values.push(resource_url);
    }

    if (is_completed !== undefined) {
      if (typeof is_completed !== 'boolean') {
        return res.status(400).json({ message: 'is_completed must be true or false.' });
      }
      updates.push('is_completed = ?');
      values.push(is_completed);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields provided.' });
    }

    values.push(req.params.id, req.user.id);

    const [result] = await pool.execute(
      `UPDATE learning_materials
       SET ${updates.join(', ')}
       WHERE id = ? AND user_id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Material not found.' });
    }

    res.json({ message: 'Material updated successfully.' });
  } catch (error) {
    console.error('Update material error:', error.message);
    res.status(500).json({ message: 'Unable to update material.' });
  }
});

// DELETE material
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.execute(
      'DELETE FROM learning_materials WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Material not found.' });
    }

    res.json({ message: 'Material deleted successfully.' });
  } catch (error) {
    console.error('Delete material error:', error.message);
    res.status(500).json({ message: 'Unable to delete material.' });
  }
});

module.exports = router;