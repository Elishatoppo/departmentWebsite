
const signupForm = document.getElementById('signupForm');

if (signupForm) {
    signupForm.addEventListener('submit', async function(event) {
        event.preventDefault();

        const name = document.getElementById('name').value.trim();
        const email = document.getElementById('email').value.trim();
        const roll_no = document.getElementById('roll_no').value.trim();
        const password = document.getElementById('password').value;
        const role = document.getElementById('role').value;
        const message = document.getElementById('message');

        if (role === 'student' && roll_no === '') {
            message.textContent = 'Please enter your roll number.';
            message.style.color = 'red';
            return;
        }

        if (role === '') {
            message.textContent = 'Please select Student or Admin.';
            message.style.color = 'red';
            return;
        }

        if (password.length < 6) {
            message.textContent = 'Password must be at least 6 characters.';
            message.style.color = 'red';
            return;
        }

        try {
            const response = await fetch('/api/signup', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name,
                    email,
                    roll_no,
                    password,
                    role
                })
            });

            const data = await response.json();

            message.textContent = data.message;
            message.style.color = response.ok ? 'green' : 'red';

            if (response.ok) {
                signupForm.reset();
            }

        } catch (error) {
            message.textContent = 'Cannot connect to server.';
            message.style.color = 'red';
        }
    });

}



const loginForm = document.getElementById('loginForm');

if (loginForm) {
    loginForm.addEventListener('submit', async function(event) {
        event.preventDefault();

        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const role = document.getElementById('loginRole').value;
        const message = document.getElementById('loginMessage');

        if (role === '') {
            message.textContent = 'Please select Student or Admin.';
            message.style.color = 'red';
            return;
        }

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email,
                    password,
                    role
                })
            });

            const data = await response.json();

            if (response.ok) {
                message.style.color = 'green';
                message.textContent = data.message;

                if (data.role === 'student') {
                    window.location.href = 'student-dashboard.html';
                } else if (data.role === 'admin') {
                    window.location.href = 'admin-dashboard.html';
                }

            } else {
                message.style.color = 'red';
                message.textContent = data.message;
            }

        } catch (error) {
            message.style.color = 'red';
            message.textContent = 'Cannot connect to server.';
        }
    });
}


async function loadStudentDashboard() {
    const welcomeName = document.getElementById('welcomeName');
    const noticesList = document.getElementById('noticesList');
    const examsList = document.getElementById('examsList');

    // If this is not the student dashboard, stop
    if (!welcomeName) return;

    try {
        // Fetch logged-in student information
        const userResponse = await fetch('/api/student/me');

        if (!userResponse.ok) {
            window.location.href = 'login.html';
            return;
        }

        const user = await userResponse.json();
        welcomeName.textContent = 'Welcome, ' + user.name + '!';

        // Fetch notices
        const noticeResponse = await fetch('/api/student/notices');
        const notices = await noticeResponse.json();

        noticesList.innerHTML = '';

        if (notices.length === 0) {
            noticesList.textContent = 'No notices available.';
        }

        notices.forEach(notice => {
            const card = document.createElement('div');
            card.className = 'notice-card';

            const title = document.createElement('h3');
            title.textContent = notice.title;

            const message = document.createElement('p');
            message.textContent = notice.message;

            const date = document.createElement('small');
            date.textContent = new Date(notice.created_at)
                .toLocaleString();

            card.append(title, message, date);
            noticesList.appendChild(card);
        });

        // Fetch exams
        const examResponse = await fetch('/api/student/exams');
        const exams = await examResponse.json();

        examsList.innerHTML = '';

        if (exams.length === 0) {
            examsList.textContent = 'No examination details available.';
        }

        exams.forEach(exam => {
            const card = document.createElement('div');
            card.className = 'exam-card';

            const subject = document.createElement('h3');
            subject.textContent = exam.subject;

            const date = document.createElement('p');
            date.textContent = 'Date: ' + exam.exam_date;

            const time = document.createElement('p');
            time.textContent = 'Time: ' + (exam.exam_time || 'Not announced');

            const room = document.createElement('p');
            room.textContent = 'Room: ' + (exam.room || 'Not announced');

            const details = document.createElement('p');
            details.textContent = exam.details || '';

            card.append(subject, date, time, room, details);
            examsList.appendChild(card);
        });

    } catch (error) {
        noticesList.textContent = 'Unable to load dashboard data.';
        examsList.textContent = 'Unable to load examination schedule.';
        console.error(error);
    }
}

// Logout button
const logoutBtn = document.getElementById('logoutBtn');

if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        await fetch('/api/logout', { method: 'POST' });
        window.location.href = 'login.html';
    });
}

// Load dashboard when page opens
loadStudentDashboard();

// Load students in Admin Dashboard
async function loadAdminStudents() {
    const studentsList = document.getElementById('studentsList');

    if (!studentsList) return;

    try {
        const response = await fetch('/api/admin/students');

        if (!response.ok) {
            studentsList.textContent = 'Unable to load students. Please login as admin.';
            return;
        }

        const students = await response.json();
        studentsList.innerHTML = '';

        if (students.length === 0) {
            studentsList.textContent = 'No students registered yet.';
            return;
        }

        students.forEach(student => {
            const card = document.createElement('div');
            card.className = 'student-card';

            const name = document.createElement('h3');
            name.textContent = student.name;

            const email = document.createElement('p');
            email.textContent = 'Email: ' + student.email;

            const roll = document.createElement('p');
            roll.textContent = 'Roll Number: ' + (student.roll_no || 'Not available');

            card.append(name, email, roll);
            studentsList.appendChild(card);
        });

    } catch (error) {
        studentsList.textContent = 'Server connection error.';
        console.error(error);
    }
}

loadAdminStudents();

// Admin: Post Notice Form
const noticeForm = document.getElementById('noticeForm');

if (noticeForm) {
    noticeForm.addEventListener('submit', async function(event) {
        event.preventDefault();

        const title = document.getElementById('noticeTitle').value.trim();
        const message = document.getElementById('noticeMessage').value.trim();
        const status = document.getElementById('noticeMessageStatus');

        try {
            const response = await fetch('/api/admin/notices', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ title, message })
            });

            const data = await response.json();

            status.textContent = data.message;
            status.style.color = response.ok ? 'green' : 'red';

            if (response.ok) {
                noticeForm.reset();
            }
        } catch (error) {
            status.textContent = 'Server connection error.';
            status.style.color = 'red';
        }
    });
}

// Admin: Add Examination Form
const examForm = document.getElementById('examForm');

if (examForm) {
    examForm.addEventListener('submit', async function(event) {
        event.preventDefault();

        const subject = document.getElementById('examSubject').value.trim();
        const exam_date = document.getElementById('examDate').value;
        const exam_time = document.getElementById('examTime').value;
        const room = document.getElementById('examRoom').value.trim();
        const details = document.getElementById('examDetails').value.trim();
        const status = document.getElementById('examMessage');

        try {
            const response = await fetch('/api/admin/exams', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    subject,
                    exam_date,
                    exam_time,
                    room,
                    details
                })
            });

            const data = await response.json();

            status.textContent = data.message;
            status.style.color = response.ok ? 'green' : 'red';

            if (response.ok) {
                examForm.reset();
            }
        } catch (error) {
            status.textContent = 'Server connection error.';
            status.style.color = 'red';
        }
    });
}

// Display notices on the homepage
async function loadHomeNotices() {

    const noticesList = document.getElementById('homeNoticesList');

    if (!noticesList) return;

    try {
        const response = await fetch('/api/public/notices');

        if (!response.ok) {
            throw new Error('Unable to fetch notices');
        }

        const notices = await response.json();

        noticesList.innerHTML = '';

        if (notices.length === 0) {
            noticesList.textContent = 'No department notices available.';
            return;
        }

        notices.forEach(notice => {

            const card = document.createElement('div');
            card.className = 'home-notice-card';

            const title = document.createElement('h3');
            title.textContent = notice.title;

            const message = document.createElement('p');
            message.textContent = notice.message;

            const date = document.createElement('small');
            date.textContent =
                'Posted on: ' +
                new Date(notice.created_at).toLocaleString();

            card.append(title, message, date);

            noticesList.appendChild(card);

        });

    } catch (error) {
        noticesList.textContent = 'Unable to load department notices.';
        console.error(error);
    }
}

loadHomeNotices();


// Admin: Post Achievement Form
const achievementForm = document.getElementById('achievementForm');

if (achievementForm) {
    achievementForm.addEventListener('submit', async function(event) {
        event.preventDefault();

        const title = document.getElementById('achievementTitle').value.trim();

        const description = document.getElementById('achievementDescription').value.trim();

        const achievement_date = document.getElementById('achievementDate').value;

        const status = document.getElementById('achievementMessage');

        try {
            const response = await fetch('/api/admin/achievements', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    title,
                    description,
                    achievement_date
                })
            });

            const data = await response.json();

            status.textContent = data.message;
            status.style.color = response.ok ? 'green' : 'red';

            if (response.ok) {
                achievementForm.reset();
            }

        } catch (error) {
            status.textContent = 'Server connection error.';
            status.style.color = 'red';
        }
    });
}

// Display Department Achievements on Homepage
async function loadHomeAchievements() {

    const achievementsList = document.getElementById('homeAchievementsList');

    if (!achievementsList) return;

    try {
        const response = await fetch('/api/public/achievements');

        if (!response.ok) {
            throw new Error('Unable to fetch achievements');
        }

        const achievements = await response.json();

        achievementsList.innerHTML = '';

        if (achievements.length === 0) {
            achievementsList.textContent =
                'No department achievements available yet.';
            return;
        }

        achievements.forEach(achievement => {

            const card = document.createElement('div');
            card.className = 'home-achievement-card';

            const title = document.createElement('h3');
            title.textContent = achievement.title;

            const description = document.createElement('p');
            description.textContent = achievement.description;

            const date = document.createElement('small');

            date.textContent = achievement.achievement_date
                ? 'Achievement Date: ' + new Date(
                    achievement.achievement_date
                ).toLocaleDateString()
                : 'Achievement Date: Not provided';

            card.append(title, description, date);

            achievementsList.appendChild(card);

        });

    } catch (error) {

        achievementsList.textContent =
            'Unable to load department achievements.';

        console.error(error);
    }
}

loadHomeAchievements();


// Admin: Display all notices
async function loadAdminNotices() {
    const noticesList = document.getElementById('adminNoticesList');

    if (!noticesList) return;

    try {
        const response = await fetch('/api/admin/notices');

        if (!response.ok) {
            throw new Error('Unable to fetch notices');
        }

        const notices = await response.json();
        noticesList.innerHTML = '';

        if (notices.length === 0) {
            noticesList.textContent = 'No notices available.';
            return;
        }

        notices.forEach(notice => {
            const card = document.createElement('div');
            card.className = 'home-notice-card';

            const title = document.createElement('h3');
            title.textContent = notice.title;

            const message = document.createElement('p');
            message.textContent = notice.message;

            const editButton = document.createElement('button');
            editButton.textContent = 'Edit';
            editButton.onclick = () => editNotice(notice);

            const deleteButton = document.createElement('button');
            deleteButton.textContent = 'Delete';
            deleteButton.style.backgroundColor = '#dc2626';
            deleteButton.onclick = () => deleteNotice(notice.id);

            card.append(title, message, editButton, deleteButton);
            noticesList.appendChild(card);
        });

    } catch (error) {
        noticesList.textContent = 'Unable to load notices.';
        console.error(error);
    }
}

loadAdminNotices();


// Edit Notice
async function editNotice(notice) {
    const newTitle = prompt('Enter the updated notice title:', notice.title);

    if (newTitle === null) return;

    const newMessage = prompt('Enter the updated notice message:', notice.message);

    if (newMessage === null) return;

    if (!newTitle.trim() || !newMessage.trim()) {
        alert('Title and message cannot be empty.');
        return;
    }

    try {
        const response = await fetch(`/api/admin/notices/${notice.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                title: newTitle.trim(),
                message: newMessage.trim()
            })
        });

        const data = await response.json();
        alert(data.message);

        if (response.ok) {
            loadAdminNotices();
        }

    } catch (error) {
        alert('Unable to update notice.');
        console.error(error);
    }
}

// Delete Notice
async function deleteNotice(id) {
    const confirmDelete = confirm(
        'Are you sure you want to delete this notice?'
    );

    if (!confirmDelete) return;

    try {
        const response = await fetch(`/api/admin/notices/${id}`, {
            method: 'DELETE'
        });

        const data = await response.json();
        alert(data.message);

        if (response.ok) {
            loadAdminNotices();
        }

    } catch (error) {
        alert('Unable to delete notice.');
        console.error(error);
    }
}
