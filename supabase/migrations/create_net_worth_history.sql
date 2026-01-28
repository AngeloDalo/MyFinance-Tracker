-- Create net_worth_history table to track daily patrimony changes
CREATE TABLE IF NOT EXISTS net_worth_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  value DECIMAL(15, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, date)
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_net_worth_history_user_date ON net_worth_history(user_id, date DESC);

-- Enable RLS
ALTER TABLE net_worth_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own net worth history"
  ON net_worth_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own net worth history"
  ON net_worth_history FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own net worth history"
  ON net_worth_history FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own net worth history"
  ON net_worth_history FOR DELETE
  USING (auth.uid() = user_id);
