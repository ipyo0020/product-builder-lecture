CREATE TABLE dream_square_posts (
  id TEXT PRIMARY KEY,
  lang TEXT NOT NULL CHECK (lang IN ('ko','en')),
  parent TEXT REFERENCES dream_square_posts(id),
  author_key TEXT,
  delete_key TEXT,
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL,
  body TEXT NOT NULL,
  image_png TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','public','hidden','deleted')),
  created_at TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes>=0)
);
CREATE INDEX dream_square_latest ON dream_square_posts(lang,status,parent,created_at DESC,id DESC);
CREATE INDEX dream_square_popular ON dream_square_posts(lang,status,parent,likes DESC,created_at DESC,id DESC);
CREATE INDEX dream_square_moderation ON dream_square_posts(status,created_at,id);

CREATE TABLE dream_square_likes (
  post TEXT NOT NULL REFERENCES dream_square_posts(id),
  actor TEXT NOT NULL,
  PRIMARY KEY (post,actor)
);
CREATE TRIGGER dream_square_like_add AFTER INSERT ON dream_square_likes BEGIN
  UPDATE dream_square_posts SET likes=likes+1 WHERE id=NEW.post;
END;
CREATE TRIGGER dream_square_like_remove AFTER DELETE ON dream_square_likes BEGIN
  UPDATE dream_square_posts SET likes=likes-1 WHERE id=OLD.post;
END;
CREATE TABLE dream_square_reports (
  post TEXT NOT NULL REFERENCES dream_square_posts(id),
  actor TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('privacy','abuse','spam','other')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (post,actor)
);
