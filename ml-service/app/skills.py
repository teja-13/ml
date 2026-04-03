SKILL_CATALOG = {
    "programming_languages": [
        "python",
        "java",
        "c++",
        "javascript",
        "typescript",
    ],
    "frontend": [
        "html",
        "css",
        "react",
        "redux",
        "next.js",
        "tailwind css",
        "bootstrap",
    ],
    "backend": [
        "node.js",
        "nodejs",
        "express",
        "express.js",
        "django",
        "fastapi",
        "spring boot",
    ],
    "databases": [
        "mongodb",
        "mysql",
        "sql",
        "postgresql",
        "firebase",
        "redis",
    ],
    "cloud_devops": [
        "aws",
        "azure",
        "gcp",
        "docker",
        "kubernetes",
        "ci/cd",
        "jenkins",
        "github actions",
    ],
    "tools": [
        "git",
        "github",
        "gitlab",
        "postman",
        "vs code",
    ],
    "api_technologies": [
        "rest api",
        "restful api",
        "graphql",
        "json",
        "api integration",
    ],
    "core_cs": [
        "data structures",
        "algorithms",
        "dsa",
        "oop",
        "oops",
        "operating systems",
        "computer networks",
        "dbms",
    ],
    "machine_learning": [
        "machine learning",
        "deep learning",
        "nlp",
        "computer vision",
        "tensorflow",
        "pytorch",
        "scikit-learn",
        "pandas",
        "numpy",
    ],
    "soft_skills": [
        "communication",
        "problem solving",
        "analytical thinking",
        "teamwork",
        "leadership",
        "adaptability",
    ],
}


def _flatten_unique_skills():
    seen = set()
    flat = []

    for category_skills in SKILL_CATALOG.values():
        for skill in category_skills:
            if skill not in seen:
                seen.add(skill)
                flat.append(skill)

    return flat


SKILLS = _flatten_unique_skills()
