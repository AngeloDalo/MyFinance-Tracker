-- ============================================
-- MyFinance Tracker - Seed Data
-- Categorie Predefinite
-- ============================================

-- ============================================
-- EXPENSE CATEGORIES (Categorie Uscite)
-- ============================================
INSERT INTO expense_categories (user_id, name, icon, is_default) VALUES
    (NULL, 'Telefono', '📱', TRUE),
    (NULL, 'Bollo Auto', '🚗', TRUE),
    (NULL, 'Prestito', '💳', TRUE),
    (NULL, 'Spedizioni', '📦', TRUE),
    (NULL, 'Benzina', '⛽', TRUE),
    (NULL, 'Uscite Fuori', '🍻', TRUE),
    (NULL, 'Cibo', '🍕', TRUE),
    (NULL, 'Netflix', '🎬', TRUE),
    (NULL, 'Libri', '📚', TRUE),
    (NULL, 'Amazon', '📦', TRUE),
    (NULL, 'Tasse Investimenti', '📊', TRUE),
    (NULL, 'Disney+', '🏰', TRUE),
    (NULL, 'Now', '📺', TRUE),
    (NULL, 'Ricarica Telefono', '💰', TRUE),
    (NULL, 'Manga', '📖', TRUE),
    (NULL, 'iTunes', '🍎', TRUE),
    (NULL, 'Spese Mediche', '🏥', TRUE),
    (NULL, 'Viaggi', '✈️', TRUE),
    (NULL, 'Assicurazione Auto', '🛡️', TRUE),
    (NULL, 'Vestiti', '👔', TRUE),
    (NULL, 'Manutenzione Auto', '🔧', TRUE),
    (NULL, 'Orologio', '⌚', TRUE),
    (NULL, 'Spese Casa', '🏠', TRUE),
    (NULL, 'Regali', '🎁', TRUE),
    (NULL, 'Fantacalcio', '⚽', TRUE),
    (NULL, 'Generatore Tasse', '💸', TRUE),
    (NULL, 'Teatro', '🎭', TRUE),
    (NULL, 'Trasporti', '🚌', TRUE),
    (NULL, 'Gestione Fondo Pensione', '📈', TRUE),
    (NULL, 'Spotify', '🎵', TRUE),
    (NULL, 'Tasse', '🏛️', TRUE),
    (NULL, 'Manutenzione Telefono', '🔨', TRUE),
    (NULL, 'Cinema', '🎬', TRUE),
    (NULL, 'Concerto', '🎤', TRUE),
    (NULL, 'Musica', '🎵', TRUE),
    (NULL, 'Università', '🎓', TRUE),
    (NULL, 'Dazn', '⚽', TRUE),
    (NULL, 'Crunchyroll', '🍥', TRUE),
    (NULL, 'VPN', '🔒', TRUE),
    (NULL, 'Museo', '🖼️', TRUE),
    (NULL, 'Commissioni Banche', '🏦', TRUE);

-- ============================================
-- INCOME CATEGORIES (Categorie Entrate)
-- ============================================
INSERT INTO income_categories (user_id, name, icon, is_default) VALUES
    (NULL, 'Stipendio', '💼', TRUE),
    (NULL, 'Vendita Usato', '💰', TRUE),
    (NULL, 'Soldi Da Nonna', '👵', TRUE),
    (NULL, 'Soldi Da Mamma', '👩', TRUE),
    (NULL, 'Soldi Da Papà', '👨', TRUE),
    (NULL, 'Dividendo', '📈', TRUE),
    (NULL, 'Borsa di studio', '🎓', TRUE),
    (NULL, 'Regalo', '🎁', TRUE),
    (NULL, 'Cashback', '💳', TRUE),
    (NULL, 'Sondaggi', '📋', TRUE),
    (NULL, 'Buoni Pasto', '🍽️', TRUE);
