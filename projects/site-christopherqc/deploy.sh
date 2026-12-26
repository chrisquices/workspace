#!/bin/bash

# Set the branch to deploy
BRANCH="main"  # Change if needed

# Navigate to project directory
cd /home/forge/christopherqc.com || exit

# Pull latest changes from Git
echo "🔄 Pulling latest changes from $BRANCH..."
git pull origin $BRANCH

echo "✅ Deploy complete for christopherqc.com"